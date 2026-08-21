# T2b-2 / TRANCHE 2 — « les six sites de pioche restants »

Agent `t2b2-t2`, 2026-08-21, 15:50 → 17:00. **Aucun commit.** Dépôt principal
jamais modifié (vérifié propre à l'entrée et à la sortie, HEAD `f0db539`,
branche `vague10-theme`). Serveur de Reda (5173) jamais approché.

> **VERDICT — la conversion est NEUTRE, mesurée sur sept bancs.** Six rendent une
> sortie **bit-identique** entre HEAD nu et HEAD+patch (`banc:etage` 44/0 avec
> ses 327 comparaisons de neutralité à 0 écart, `banc:rotation` 13/0,
> `banc:gestes` 23/0, `banc:coupe-biais` 11/1 — le KO est le constat n°21 —,
> `banc:lame-droite` 6/0, et la sonde `transportTest`) ; `banc:cout-lasso` rend
> les **mêmes ensembles au trait près** (622 candidats · 35 à cheval · 441
> enfermés · 71 payants · 71 transverses · 33 aperçus) et ne diffère que par
> trois mesures de temps ; `banc:zoom-profond` rend **la même séquence de 100
> verdicts** et les mêmes 7 rouges connus, et j'ai mesuré que les lignes qui
> bougent entre les deux arbres sont **exactement les mêmes** que celles qui
> bougent entre deux runs du **même arbre nu** (36 lignes, mêmes numéros).
>
> **Le résultat qui n'était pas prévu** : sur les six sites nommés par la table,
> **trois n'avaient rien à convertir** — ce sont des frontières de CADRE (V), pas
> des pioches — et **quatre sites P que la table ne nommait pas** devaient l'être
> sous peine de demi-conversion. Le détail est au § 1 ; c'est le code de HEAD qui
> a tranché, comme le brief le demandait.

> ## ⚠️ DELTA v2 (16:59) — LIRE AVANT DE COMMITTER
>
> La garde a rendu **PAS DE BLOQUANT** : la conversion est juste, la neutralité
> établie au bit, et les quatre sites entraînés (§ 1.b) « étaient bien les vrais ».
> Mais en contre-vérifiant mes quatre verdicts « V — aucun changement », elle a
> trouvé **un bug PRÉEXISTANT et indépendant des nœuds**, que j'ai vérifié au code
> avant de l'écrire (jamais sur parole) :
>
> **Le rite de rebasage d'origine flottante ne décale pas les frontières de
> sélection.** La boucle `if (shift)` de `camera.rebaseIfNeeded()` (ticker,
> `main.ts:16887` dans l'arbre patché — la garde citait 16767, la numérotation de
> l'arbre nu) décale les ancres de loupe, les traits, l'index, les chunks, les
> repères, la région d'export, la référence, les guides et la boîte de texte.
> Elle ne décale **ni `selLassoWorld`, ni `chemin`**. Et `stack.shift` ne parcourt
> que les CHAMPS de chunks (`for (const f of this.champs(sc)) f.shift(…)`), donc
> **`fxMasque` n'est décalé par personne** — or `MasqueTrait` est en unités monde,
> `ajust.ts` le dit à son site.
>
> Le cas qui pique le plus est `chemin` : il vit en monde **précisément pour
> survivre à un pan entre deux taps**, et c'est pendant ce pan qu'un rebasage peut
> tomber. Mes verdicts restent EXACTS sur le repère — l'aller-retour composé est
> cohérent même caméra descendue —, mais un « aucun changement » sans cette
> réserve aurait refermé la question. Ce que la racine garantissait n'était pas
> seulement un repère commun : c'était aussi une **origine stable** (leçon n°106).
>
> **Le patch à committer est `<scratchpad>/t2b2-t2-v2.patch`** (sha256
> `e3b6448d…`, base `f0db539`). La v1 est renommée `t2b2-t2-v1-PERIME.patch`.
>
> **Le delta v1 → v2 est de 46 lignes, TOUTES des commentaires** — mesuré, pas
> supposé : le diff des deux blobs, filtré des lignes commençant par `//` ou `*`,
> est **vide**, et `camera.ts` est inchangé à zéro ligne près. Aucune ligne
> exécutable ne bouge, donc **le lien entre les mesures du § 5 et le patch à
> committer est préservé** : les sorties de banc décrivent bien le code qui sera
> committé. `tsc --noEmit` et `npm run build` verts ; `git apply --check` **sans**
> 3-way sur un `f0db539` vierge : exit 0. Dérogation accordée par le lead, sur le
> modèle du v2 de T1 : aucun banc rejoué.
>
> Les trois autres points de la garde (registre `docs/dettes-zoom-phase2.md` à
> créer, « sans allocation » à corriger, § 8 à ne pas lisser) sont pris en charge
> par le lead au commit — pas par ce patch, qui reste mono-sujet.

---

## 1. La reconnaissance AVANT de coder — ce que le code de HEAD dit de la table

La table du jalon nomme six sites restants par leur FONCTION. En les lisant dans
HEAD, deux choses apparaissent.

### a. Trois des six sont des frontières de CADRE, et n'ont rien à convertir

| site nommé | ce qu'il fait de ses coordonnées | verdict |
|---|---|---|
| `selectByLasso` l.7689 (`selLassoWorld`) | mémorise la FRONTIÈRE en monde ; `drawSelectionLasso` la reprojette à chaque frame par `worldToScreenX/Y`, **l'inverse exact** | catégorie **V** — paire cohérente, aucun changement |
| `finirTapDeSelection` l.10903 | pose un SOMMET du chemin polygonal ; `cheminVersEcran` le renvoie à l'écran par l'inverse exact | **V** — idem |
| lasso du `pointerup` l.15409 | le chemin du segment à main levée, même aller-retour | **V** — idem |

C'est le même résultat que les onze sites V du jalon (« aucun changement, et
c'est un résultat »), et il tient à un fait vérifiable : **le lasso passe son
polygone à `selectByLasso` en px ÉCRAN**, jamais en monde (`marqueeBuf` le dit
déjà à son site). Le repère du CADRE ne touche donc jamais un trait ; ce qui
interroge les traits est en aval.

Les trois sont **marqués au code** (une phrase chacun) : le verdict doit être
lisible là où la question se pose, sinon la relecture suivante le refera. **Et
depuis la v2, chacun porte la réserve de l'encadré ci-dessus** — le verdict est
juste sur le repère, mais ces trois détenteurs de monde sont absents du rite de
rebasage, ce qui est un bug distinct et antérieur.

Le quatrième, `poserMasque.mondeDe`, est du même ordre mais mérite sa propre
phrase : `ecranDe` / `mondeDe` / `mondeParPixel` forment **une triade** — même
repère, même échelle, même inverse — et les traits de masque qu'elle sert à poser
vivent à la racine (un masque appartient à un CALQUE et **ne porte pas de `nd`**,
là où un `StrokeRec` en porte un obligatoire). Rien à convertir tant que c'est
vrai ; et le jour où ce ne le sera plus, les TROIS changent ensemble. Écrit au
code, parce que c'est exactement ce que la table demandait (« le rappel exposé
doit DIRE son nœud à l'appelant ») — avec, depuis la v2, la même réserve : c'est
`stack.shift` qui ne décale pas `fxMasque`, et il ne parcourt que les champs de
chunks.

### b. Quatre sites P que la table ne nommait pas — et qu'il fallait convertir

La table classait les `screenToWorld` ; le vrai site P d'une pioche est souvent
la projection INVERSE (le trait candidat vers l'écran), qui n'est pas un
`screenToWorld`. Ils sont entraînés mécaniquement par `selectionCandidates` : dès
que celle-ci rend des candidats de plusieurs nœuds, tout ce qui les projette
DOIT parler de leur nœud, sinon le site est **converti à moitié** — le motif
exact du bloquant de la garde T1.

| site P réel | expression de racine, dans HEAD |
|---|---|
| `selectionCandidates` (4 coins + `index.query`) | `screenToWorld` ×4, puis l'index de la RACINE **en dur** |
| `selectByLasso`, projection des candidats | `camera.zoom / s.drawZoom` · `worldToScreenX/Y(s.originX, s.originY)` |
| `performCut`, projection des candidats | les mêmes trois lignes, mot pour mot |
| `polyToStrokeLocal` (4 appelants) | les mêmes trois lignes, mot pour mot |

## 2. Résumé du diff

| | |
|---|---|
| fichiers | `src/camera.ts` (+43 / −0), `src/main.ts` (+170 / −27) |
| effet total | **16 hunks · 215 ajouts · 29 retraits** (dont ~150 lignes de commentaire) |
| patch à committer | `<scratchpad>/t2b2-t2-v2.patch` — sha256 `e3b6448d…`, s'applique **sans 3-way** sur un arbre `f0db539` vierge (`git apply --check` exit 0) |

**Ce que ça fait, en trois lignes.** La caméra gagne `noeudVersEcran(wx, wy, nd)`
— l'inverse d'`ecranVersNoeud`, sans allocation, écrivant dans `ecrX/ecrY` — et
`vueZoom` reste lisible après l'appel : c'est la TRIADE (origine projetée,
échelle, angle) qu'une pioche doit lire d'un seul étage. `selectionCandidates`
boucle sur les nœuds actifs et interroge `indexFor(nd)`. Les trois sites qui
projettent un candidat (`selectByLasso`, `performCut`, `polyToStrokeLocal`)
prennent leur triade dans le nœud du trait testé, et le posé sur la boîte de
sélection lit le point et sa marge dans le nœud de la sélection. Aucun
comportement ne change tant que `ndNaissance()` rend 0.

---

## 3. Auto-checklist §2 — les six classes, sur ce diff

### 1. Unités (n°50) — la classe centrale, une ligne par expression touchée

| site | expression | membre gauche | membre droit | verdict |
|---|---|---|---|---|
| `noeudVersEcran` | `(wx − vueX)·vueZoom·cosA − (wy − vueY)·vueZoom·sinA + viewW/2` | `wx/wy` en unités de `nd` ; `vueX/vueY` posés par `poserVue(nd)`, **mêmes unités** | `vueZoom` = px écran / unité de `nd` | homogène — rend des **px écran** |
| `selectionCandidates` ×4 coins | `ecranVersNoeud(x, y, nd)` | `x0/x1/y0/y1` = bbox du polygone, en **px écran** | — | homogène ; le rectangle rendu est en unités de `nd`, et il part dans `indexFor(nd)`, dont les bbox sont **du même nœud** (invariant d'`indexFor`) |
| `selectByLasso` | `sc = vueZoom / s.drawZoom` | px écran / unité de `s.nd` | px dessin / unité de `s.nd` | homogène → **px écran / px dessin**, l'unité que `sc·(lx·c − ly·sn)` exige |
| idem | `px = osx + sc·(…)` comparé à `polyX0`, `rEcr` | `osx` = px écran (sorti de `noeudVersEcran` sur `s.nd`) | `poly` est en px écran, `rEcr = s.brush.size·sc` aussi | homogène — **et c'est le point qui portait le risque** : `osx` du nœud avec un `sc` de racine aurait posé la géométrie d'un étage à l'origine d'un autre |
| `performCut` | les trois mêmes | idem | idem | homogène, même démonstration |
| `polyToStrokeLocal` | `inv = s.drawZoom / vueZoom` | px dessin / unité de `s.nd` | px écran / unité de `s.nd` | homogène → px dessin / px écran, appliqué à `poly[i] − osx` qui est en **px écran** |
| pointerdown boîte | `wx ≥ b[0] − m` | `wx` = `ecranVersNoeud(…, ndCommun(selected))`, unités du nœud de la sélection | `b` = `selectionBBoxWorld()`, bornes `s.wx0…` **des traits sélectionnés**, donc de LEUR nœud | homogène |
| idem | `m = 8 / vueZoom` | marge en unités du nœud | 8 px **écran** ÷ (px écran / unité) | homogène — `vueZoom` posé par l'appel de la ligne précédente, jamais un zoom d'ailleurs |

**Le point qui porte la tranche, démontré au code et pas seulement mesuré** :
`noeudVersEcran(wx, wy, 0)` doit rendre le même bit que `worldToScreenX/Y`.
`poserVue(0)` avec `camera.node === 0` prend la branche `nd === this.node` et
**recopie** `_x/_y/_z` ; les accesseurs `x/y/zoom` rendent ces mêmes champs à la
racine. L'expression est identique **opérande pour opérande**, y compris le
parenthésage `(wx − cx) * z` (et non `wx*z − cx*z`). Caméra descendue, la
démonstration est celle que T1 a écrite pour `ecranVersNoeud` : `composer` et
`chaine(node, 0)` parcourent les mêmes nœuds dans le même ordre, avec la même
formule, et `facteurRacine` compte le même `d` — donc `vueZoom === zoom`.

Rien d'autre n'est comparé : le tri de `selectionCandidates` n'existe pas (elle
empile), et les candidats se départagent en aval sur des grandeurs d'écran ou sur
les clefs du document.

### 2. État transitoire (n°49)

**Aucun drapeau ajouté** — ni sur `StrokeRec`, ni sur un calque, ni au module.
Aucune branche de montage/démontage/cuisson n'a de nouvelle obligation :
`refreshVisible` (les deux branches, dense comprise), `processMountQueue`, la
purge de `mounted`, `compose`, les tuiles et les vignettes ne sont **pas
touchées** — le diff ne contient que `camera.ts` et sept sites d'interaction.

Trois états transitoires *de fait*, chacun vérifié :

**(a) `camera.ecrX/ecrY`, tampon de retour neuf.** Durée de vie : jusqu'au
prochain appel. Les cinq sites qui le lisent copient **immédiatement** dans des
locales, avant tout autre appel à la caméra (vérifié un par un au grep de
`camera.ecrX|ecrY|ptX|ptY|vueX|vueY|vueZoom` : les 54 lignes que main.ts y
consacre suivent toutes cette discipline). Le cas le plus tendu est `selectByLasso`, qui rappelle
`polyToStrokeLocal` **dans** sa boucle — donc réécrit `ecrX/ecrY/vue*` — mais
`sc/osx/osy` y sont déjà des `const`. Et j'ai écrit `ecrX/ecrY` **en plus** de
`ptX/ptY` plutôt que de les réutiliser : trois sens (point monde, vecteur, point
écran) dans deux champs serait le piège à relecture que T1 refuse déjà.

**(b) `noeudsActifs()` rend un tampon de module partagé.** Ma boucle est le
**cinquième** site d'itération (le commentaire du tampon disait QUATRE : je l'ai
mis à jour — un commentaire qui compte faux est la n°116). Rien de ce qui
s'exécute dans ma boucle ne rappelle `noeudsActifs()` : `ecranVersNoeud`,
`indexFor`, `SpatialIndex.query` et son callback (qui ne fait que `push`).
Et `selectionCandidates` n'est appelée depuis aucune des quatre autres boucles
(ses deux appelants, `selectByLasso` et `performCut`, itèrent son résultat
`.slice()`, une **copie**).

**(c) Quatre sorties anticipées nouvelles**, toutes sur « nœud injoignable » ou
`ndCommun === -1`. Elles sont **inatteignables aujourd'hui**, et surtout j'ai
vérifié qu'**aucune ne laisse d'état à moitié posé** — c'est la dette que T1
signalait et que le brief demande de ne pas reproduire :

| sortie | état posé avant elle | verdict |
|---|---|---|
| `selectionCandidates`, `continue` par nœud | aucun (les copies de coins sont des locales ; `out` n'a rien reçu pour ce nœud) | propre |
| `selectByLasso`, `continue` avant `sc` | aucun (le trait n'est ni teinté ni compté) | propre |
| `selectByLasso`, `polyLocal === null` | `lassoCout.payants++` **déjà incrémenté** | voir la réserve n°2 du § 7 — compteur de SONDE, aucun état de geste ; le repli teinte le trait s'il est dedans, donc **rien n'est perdu** |
| `performCut`, `continue` avant `sc` / `lineLocal === null` | idem, `lameBilan.payants++` | même réserve, même nature |
| `pointerdown` boîte | **aucun** : `movingSel`, `moveStarted`, `moveDown*`, `moveLast*`, `moveTotal*`, `moveIds` ne s'écrivent que **dans** la branche prise, jamais avant le test | propre — et c'est délibérément l'inverse du `startXform` de T1 |

Le `pointerdown` mérite qu'on le dise en clair : quand la question « le posé
est-il dans la boîte ? » n'a pas de réponse, le geste tombe dans la branche du
dessous (poser / tracer), **exactement comme un clic à côté**. C'est un chemin
déjà exercé, pas un chemin neuf.

### 3. TDZ (n°11)

**Sans objet, argumenté.** Le diff n'ajoute **aucune** déclaration au niveau
module de `main.ts`, aucune variable à `clearSelection`, aucune à un callback de
`tools.install`. `ndBoite` et `dansBoite` sont des locales du handler
`pointerdown` (déclarées avant leur usage, dans le même bloc) ; `ax…dy`, `osx`,
`osy`, `sc`, `inv` sont des locales de boucle ; `ecrX/ecrY` sont des **champs
d'instance** de `Camera`, initialisés à `0` à la déclaration. Aucune fonction
nouvelle n'est ajoutée à `main.ts` (seule une méthode de classe l'est).

### 4. Boucle de travail de fond (n°33/50)

**Ni la cuisson, ni la recuisson, ni `chunkfield.ts`, ni aucun `append`/`remove`
ne sont touchés.** Les appels ajoutés sont des lectures.

Un seul effet de bord, déjà nommé par T1 : `indexFor(nd)` **crée** un
`SpatialIndex` vide s'il n'existe pas, donc ma boucle peut en créer un par nœud
actif. Conséquence : `tousLesIndex()` passerait de `[index]` à `[index, …]`, et
son unique lecteur est `remplacerDocument` (`ix.clear()` sur un index vide =
trois affectations). Croissance **bornée** (un index par nœud visité, jamais
réarmée), et inatteignable tant que la caméra reste à la racine — `indexFor(0)`
court-circuite **avant** la Map.

Cycle « après convergence + un trait de plus » : le diff ne touche ni
`endStroke`, ni `addStroke`, ni `mountStroke`, ni aucune invalidation. Le système
se stabilise comme avant. **Vérification empirique** : `banc:zoom-profond` assert
« 0 re-tessellation » et « ≤ 1 re-tessellation par frame de pan » (la n°33 est
citée dans son propre libellé) — **même verdict des deux côtés**, sur trois runs.

### 5. Fondu et geste (n°47/41)

**Sans objet, argumenté.** Aucun chemin de fondu n'est touché : le diff ne
contient ni `fade`, ni `epoch`, ni aucune remise à zéro d'apparition. Rien de ce
qui se **déplace** ne change de chemin (`moveStrokes` n'est pas touché, l'undo
non plus). Le seul appel qui repeint est `tintSelected(s)` dans le repli
inatteignable de `selectByLasso` — et c'est le chemin que la fonction emprunte
déjà trois fois ailleurs pour ses rabats. Aucune mesure post-fondu n'est ajoutée.
Vérification empirique : `banc:gestes` (21 gestes interrompus : Échap, Suppr,
undo pendant geste, pointercancel, second doigt) — sortie **bit-identique**.

### 6. Vérité document vs état de rendu (n°48/43)

`selectionCandidates` interroge `indexFor(nd)`, qui est un index **du document**
(`SpatialIndex<StrokeRec>(strokes)`), et empile des `strokes[id]` ; elle ne
consulte ni chunk, ni mesh, ni cache, et ne fait affirmer à personne un
« vide / présent ». `ndCommun(selected)` lit `s.nd` sur des `StrokeRec` **du
document**. `polyToStrokeLocal` lit `s.originX/originY/drawZoom/nd`, quatre
champs du document.

Le seuil qui pourrait ne pas être atteignable est le `null` de
`polyToStrokeLocal` : il l'est **dans le domaine réel** dès qu'un trait vivra
dans un nœud hors de la chaîne de la caméra (un autre embranchement du zoom), et
il est aujourd'hui inatteignable par construction — le code le dit lui-même.

---

## 4. Construction

```
npx tsc --noEmit  → exit 0
npm run build     → exit 0   (dist/assets/index-*.js  922,78 kB, built in 2,31 s)
```

⚠️ Fait mesuré au passage, qui invalide un raccourci qu'on serait tenté de
prendre : **le bundle n'est PAS reproductible** — deux builds du même src rendent
deux sha différents (`59fe785c…` puis `123ef70f…`). On ne peut donc pas prouver
« ce commentaire ne change rien à l'exécution » par le sha du dist.

---

## 5. Mesures — A/B nu contre patché, tout sous le jeton

Deux blocs, jeton pris à **16:09:09** (libéré 16:28) et **16:29:46** (libéré
16:35), trap vérifiant le propriétaire. Deux worktrees, deux `node_modules`
clonés APFS (`cp -Rc`), deux serveurs Vite **5324** (patché) et **5325** (nu),
chauffés par `curl` en boucle (chauds aux tours 1-2), **jamais 5173**. Bancs
joués **séquentiellement** (un seul navigateur headless vivant à la fois), depuis
le **dépôt principal** — donc avec le même instrument des deux côtés, et depuis
le chemin à ESPACES (n°128). Idle relevé avant chaque banc : **80,8 % à 89,3 %**,
au-dessus du seuil déterministe (35 %) **et** du seuil de temps (70 %) partout.

### 5.a Le tableau, banc par banc

| banc | NU (`f0db539`) | PATCHÉ | diff des sorties |
|---|---|---|---|
| `banc:etage` | **44 OK · 0 KO · 2 CP** | **44 OK · 0 KO · 2 CP** | **0 ligne** (sha256 égaux) |
| `banc:rotation` | 13 OK · 0 KO · 2 CP | 13 OK · 0 KO · 2 CP | **0 ligne** |
| `banc:gestes` | 23 OK · 0 KO · 3 CP | 23 OK · 0 KO · 3 CP | **0 ligne** |
| `banc:coupe-biais` | 11 OK · **1 KO** · 1 CP | 11 OK · **1 KO** · 1 CP | **0 ligne** |
| `banc:lame-droite` | 6 OK · 0 KO · 2 CP | 6 OK · 0 KO · 2 CP | **0 ligne** |
| `banc:cout-lasso` | 6 OK · 0 KO · 2 CP | 6 OK · 0 KO · 2 CP | 12 lignes, **toutes des ms** (§ 5.c) |
| `banc:zoom-profond` | 7 KO connus | 7 KO connus | 36 lignes, **classées** (§ 5.d) |
| `transportTest` (sonde) | `ok:true · pire 1,137e−13` | **identique** | **0 ligne** |

Le KO de `coupe-biais` est le **constat n°21** (« au lasso OBLIQUE le morceau
déplacé déborde de 4,5 % ») : préexistant, identique au dixième de point des deux
côtés, et le cas 4 du même banc mesure que ce débord **survit inchangé** à une
recuisson LOD (4,5 % → 4,5 %).

Le banc `etage` porte la preuve la plus forte de neutralité : ses quatre cas
**NEUTRE** comparent 99 + 99 + 99 + 30 = **327 champs au témoin `78dfc74`** dans
les régimes direct / composite / legacy / farMode — **0 écart**, image au pixel
et caméra au bit, des deux côtés. (Le témoin est bien LU : sa prémisse est verte,
donc le correctif `fileURLToPath` de la n°128 tient depuis ce chemin à espaces.)

### 5.b Couverture PAR SITE converti — et le trou que j'ai comblé

| site converti | banc(s) qui le traversent | preuve que le banc y passe vraiment |
|---|---|---|
| `selectionCandidates` | `cout-lasso`, `rotation`, `coupe-biais`, `lame-droite` | `cout-lasso` rapporte **622 candidats** ; `rotation` est le banc écrit POUR les 4 coins (il balaie les angles et rapporte « sélection 1 » à 0°, 22,9°, 90°, 180°, 270°, avec « premier angle qui rate — aucun ») |
| `selectByLasso`, triade du candidat | `cout-lasso`, `rotation`, `coupe-biais`, `gestes` | `cout-lasso` : 71 payants · 71 transverses · 33 aperçus |
| `polyToStrokeLocal` (+ ses 4 appelants) | `coupe-biais`, `cout-lasso`, `lame-droite`, **sonde `transportTest`** | 71 transverses passent par `polyLocal` ; `lame-droite` par `lineLocal` |
| `performCut`, triade du candidat | `lame-droite`, `gestes` (cas 9-11 : lame interrompue) | `lame-droite` 6/0, sortie bit-identique |
| `bakedCroiseLame` | `lame-droite` (ses messages de refus) | — |
| `pointerdown` boîte (`dansBoite`) | `gestes` cas 20, `rotation` | le cas 20 pose le doigt à **(700, 460)**, à l'intérieur d'un lasso qui couvre 350-1050 × 420-500 : il entre bien dans la branche `b` |
| `camera.noeudVersEcran` | tous les précédents + `etage` | — |
| les 4 sites « aucun changement » (V) | `cout-lasso`, `gestes` (7, 8), `rotation` | ils sont sur le chemin de tous les gestes de lasso joués |

**Le trou que je comble** : `__encre.transportTest()` — la sonde qui oblige
`polyToStrokeLocal` (écran → local) et `mondeVersStrokeLocal` (monde → local) à
rester d'accord — **n'est appelée par AUCUN des 30 bancs** (vérifié au grep). Or
c'est précisément le garde-fou du site que je remanie le plus. J'ai écrit
`<scratchpad>/sonde-transport.mjs`, dix lignes, qui ne fait que la jouer : elle
rend `pire = 1,137e−13` pour une tolérance de `1e−6`, **identique des deux
côtés**. Et j'ai converti sa route B en même temps que la fonction : elle
projetait par `worldToScreenX` (racine) un polygone construit sur `s.originX`
(unités de `s`) — elle aurait crié sur un trait profond pour une raison qui n'est
pas celle qu'elle teste (n°126, l'instrument qui ne regarde plus son sujet).

**Trou restant, nommé** : aucun banc joué ne glisse une **grosse** sélection ni
ne pose le doigt dans une boîte de sélection **sous canevas tourné** ; le
`pointerdown` converti n'est donc exercé que dans sa configuration simple.

### 5.c `banc:cout-lasso` — mêmes ensembles, ms différentes

Les douze lignes de diff portent trois nombres, et **aucun** compte :

```
patché : … candidats 622 · horsPortée 0 · àCheval 35 · enfermés 441 · dehorsProches 146
         · PAYANTS 71 (11.4 %) · transverses 71 · aperçus 33 · 75.3 ms · tâche 82 ms
nu     : … candidats 622 · horsPortée 0 · àCheval 35 · enfermés 441 · dehorsProches 146
         · PAYANTS 71 (11.4 %) · transverses 71 · aperçus 33 · 75.9 ms · tâche 83 ms
```

Le second geste va dans l'autre sens (19,2 ms patché contre 17,8 nu) : l'écart
n'est pas systématique, donc c'est du bruit de temps et non un coût de la
tranche. **Les sept ensembles sont égaux au trait près** — c'est le résultat qui
compte pour une conversion de repère.

### 5.d `banc:zoom-profond` — le bruit mesuré, pas supposé

Trois runs : patché, nu, **et un second nu**, ce dernier joué exprès pour
mesurer la variabilité **intérieure** à un arbre.

| | patché | nu run 1 | nu run 2 |
|---|---|---|---|
| bilans des six sections | `6/0 · 55/2 · 12/3 · 3/0 · 12/2 · 5/0` | **identiques** | **identiques** |
| sha des titres des rouges | `81f97e17…` | `81f97e17…` | `81f97e17…` |
| sha de la **séquence des 100 verdicts** | `f9a5e68c…` | `f9a5e68c…` | `f9a5e68c…` |

Et le contrôle décisif : **les lignes qui diffèrent sont exactement les mêmes**,
aux mêmes numéros, que l'on compare deux arbres ou deux runs du même arbre nu :

```
nu1 vs nu2 (MÊME arbre) : 120,129c · 132c · 146c · 148c · 162,164c · 289,290c   (36 lignes)
patché vs nu1           : 120,129c · 132c · 146c · 148c · 162,164c · 289,290c   (36 lignes)
```

Ce sont le tableau des paliers de zoom (mesures d'écran) et cinq mesures de
temps. Les 7 rouges sont ceux que T1 classait préexistants à HEAD (`T4
precisionEcran`, `coût zoom ordinaire`, `MUR bord`, `instrument butée`, `MUR
composite`, `T3 bord`, `T3 pan dans le budget`).

### 5.e L'incident, sans lissage

Le **premier** run `banc:etage` côté patché est mort à 16:09:29 sur
`Execution context was destroyed, most likely because of a navigation`, après
2 OK. **C'est ma faute, et la cause est certaine** : j'ai édité un commentaire de
`src/main.ts` dans le worktree **pendant que Vite le servait**, et le HMR a
rechargé la page sous le banc. J'ai immédiatement **restauré le fichier au bit**
(sha256 revérifié, égal au sha gelé), laissé le bloc finir, puis **rejoué le banc
dans un second bloc** dont le journal relève le sha du src **avant et après** ses
runs — les deux sont égaux. Le rejeu rend 44 OK · 0 KO · 2 CP, et sa sortie est
**bit-identique** à celle du nu.

Deux conséquences que je porte plutôt que de les taire : la sortie du run mort a
été **écrasée** par le rejeu (même nom de fichier), elle n'existe plus ; et il y a
là une règle de méthode qui n'est écrite nulle part — **on ne touche pas au src
d'un worktree servi par un serveur de dev pendant un bloc de mesure**, le HMR
transforme n'importe quelle édition, fût-elle un commentaire, en navigation.

---

## 6. Gel

| pièce | chemin |
|---|---|
| patch à committer | `<scratchpad>/t2b2-t2-v2.patch` — sha256 `e3b6448d09b694c38420e57bf7da547622eeecbf2452854c5071b0575d40b424` |
| patch v1, PÉRIMÉ | `<scratchpad>/t2b2-t2-v1-PERIME.patch` — sha256 `58de1616…`, celui qui a été MESURÉ |
| blobs | `<scratchpad>/t2b2-t2-blobs/` — `*.patche` (v1, mesuré) et `*.v2` (à committer) |
| manifeste à cinq empreintes | `<scratchpad>/t2b2-t2.SHAS.txt` (sortie · banc · **src joué** · idle · **CWD**) |
| sorties de banc (19 fichiers) | `<scratchpad>/t2b2-t2/*.txt` |
| journaux des deux blocs | `<scratchpad>/t2b2-t2/journal.txt`, `journal2.txt` |
| scripts | `<scratchpad>/bloc-t2b2-t2.sh`, `bloc2-t2b2-t2.sh`, `sonde-transport.mjs` |

Check de non-régression par symbole : `git log f0db539..HEAD -- src/` est **vide**
— personne n'a committé sous ma base, il n'y a donc rien que ce patch puisse
reverser en silence. Le patch se ré-applique sur un arbre `f0db539` vierge
**sans 3-way** (`git apply --check` exit 0) : la garde peut le reproduire.

---

## 7. Risques et questions ouvertes — sans lissage

1. **`polyToStrokeLocal` rend désormais `number[] | null`, et ses quatre
   appelants doivent traiter le `null`.** J'ai choisi le refus explicite plutôt
   qu'un tableau vide (qui aurait été un refus déguisé en réponse), mais les
   quatre replis sont des décisions que je prends seul : lasso → **trait pris
   entier** s'il est dedans (rien n'est perdu) ; lame → **rien n'est tranché** ;
   `bakedCroiseLame` → « je n'affirme pas qu'il a été traversé » ; sonde → refus
   nommé. Les quatre sont inatteignables aujourd'hui. **C'est la première chose
   que je porte à la garde.**
2. **Deux compteurs de sonde sont incrémentés AVANT le refus** :
   `lassoCout.payants++` et `lameBilan.payants++`. Sur le chemin `null`, un trait
   serait compté « payant » sans avoir été traité. Aucun état de geste n'est en
   jeu (ce sont des compteurs d'explication), et le cas est inatteignable — mais
   c'est une demi-vérité de sonde, et la n°117 dit qu'un refus qui devient
   atteignable a besoin de SON compteur et de SA phrase.
3. **`selectionBBoxWorld()` mélange deux sources, et je n'en interroge qu'une.**
   La boîte est l'union de `selected` **et** de `pendingInsideBox` (les parents
   d'une découpe en attente) ; `ndCommun(selected)` ne voit que la première. Si
   une sélection vide coexistait avec des découpes en attente, la boîte
   existerait et son nœud serait supposé `0`. Aujourd'hui juste (tout est à la
   racine) ; **à trancher avant la levée de l'épingle**. Je ne l'ai pas écrit au
   code, et je dis pourquoi au point 8.
4. **`noeudVersEcran` a un jumeau non partagé** : `layoutStroke` refait la même
   arithmétique inline (il a déjà posé sa vue, et il tourne par trait monté et
   par frame — l'appel n'y est pas payable). J'ai écrit l'ANCRAGE dans le
   commentaire de la nouvelle méthode, sur le modèle de `worldToScreenX` et de
   ses trois copies de `chunkfield.ts`. **Le typecheck ne verra pas leur
   divergence** ; rien ne les oblige à rester d'accord, contrairement à
   `polyToStrokeLocal`/`mondeVersStrokeLocal` qui, eux, ont un test.
5. **Le coût de `poserVue` par candidat n'est pas mesuré dans le régime qui le
   paierait.** Aujourd'hui `poserVue(nd)` avec `nd === camera.node` fait trois
   recopies (mesuré : `cout-lasso` ne bouge pas). Mais caméra **descendue** et
   traits à la racine, chaque candidat paie un `table.chaine()` qui **alloue** —
   jusqu'à 20 000 fois au relâché d'un lasso. C'est un relâché, pas une frame, et
   aucun banc ne joue ce régime. **Non mesuré, et je ne le prétends pas.**
6. **Trois des six sites nommés ne changent pas, et c'est un jugement.** Je
   soutiens qu'une frontière de sélection appartient au CADRE (elle fait un
   aller-retour exact par la racine, elle ne touche aucun trait), mais c'est un
   arbitrage, pas une mesure — et la garde a montré en le contre-vérifiant que le
   verdict, juste sur le repère, cachait une **seconde question** : ces trois
   détenteurs de monde sont absents du rite de rebasage (encadré DELTA v2). La
   conséquence connue est aussi une **perte de précision**
   au zoom profond — un chemin mémorisé en coordonnées de racine perd ses
   chiffres significatifs quand le zoom composé est grand, exactement ce que
   `mondeParPixel` fait valoir pour le pinceau de masque. Écrit au code, non
   corrigé : donner un nœud à `chemin` et `selLassoWorld` est un état de plus,
   avec toutes ses branches de pose et d'effacement (classe n°49) — une
   sous-tranche à soi.
7. **Le `pileClic` de `selectAt` reste en unités de racine** (`screenToWorld` +
   `CLICK_TOL_PX / camera.zoom`) : c'est la mémoire du clic précédent, qui sert
   au « clic pour passer derrière ». T1 l'avait déjà signalé (sa réserve n°2) et
   la table ne le compte pas dans les six. Il reste donc **un septième site P**,
   inoffensif tant que tout est à la racine, mais qui empêchera de viser
   « derrière » en profondeur. Le convertir demande de décider dans quel nœud vit
   la mémoire d'un clic — une décision, pas une conversion.
8. **Je n'ai rien écrit au code après le gel, délibérément.** J'aurais voulu
   marquer la dette n°3 dans `main.ts` ; toucher au src aurait détaché le patch
   livré des mesures (le manifeste à cinq empreintes tombe), et j'ai mesuré que
   le bundle n'est pas reproductible, donc l'équivalence n'aurait pas pu se
   prouver mécaniquement. Si la garde veut ces marquages, ce sera un **v2 assumé**
   avec sa dérogation écrite, comme le v2 de T1.
9. **Aucun de ces bancs n'atteint le ressenti.** Rien ici ne dit que le lasso est
   agréable ; seulement que rien de mesurable n'a bougé. Le gate reste celui de
   Reda.

---

## 8. Banc pour Reda — ce qu'aucun agent ne peut jouer

Dans Chrome sur `npm run dev`, arbre = `f0db539` + `t2b2-t2.patch`. La prédiction
de la tranche est **« rien ne change »** : tout écart visible est un bug.

1. **`?seed=100000`** — le contrôle de non-régression : dessiner trois traits,
   zoomer/dézoomer, l'image doit être celle d'avant le patch.
2. **Le lasso, dans ses quatre modes** (main levée, polygonal, rectangle,
   ellipse), sur `?seed=8000` : ce qui est entouré est pris, ce qui déborde est
   découpé en aperçu. C'est la fonction la plus remaniée.
3. **Le lasso sous canevas TOURNÉ** (`R` maintenu, ~45°) : c'est le geste qui a
   donné naissance à la règle des quatre coins, et c'est le site que je viens de
   mettre en boucle. Entourer deux traits à 0°, 45°, 90° — les deux doivent être
   pris à chaque angle.
4. **Le glissement depuis l'INTÉRIEUR de la boîte de sélection** — le site
   converti qui vit dans `pointerdown`. Sélectionner, glisser 8 étapes, Échap en
   cours, Suppr en cours, ⌘Z, ⌘⇧Z. Puis recommencer avec une **grosse** sélection
   (tout sélectionner sur `?seed=8000`) : chercher un accroc au premier pixel du
   glissement — c'est le risque n°5, celui qu'aucune machine ne mesure ici.
5. **Les poignées** juste après : le coin ne doit pas sauter sous le curseur (le
   hit-test des poignées passe AVANT mon test, et il n'a pas changé).
6. **La lame** (T20) et les **Ciseaux** : couper un trait épais en biais, la
   coupe tombe où la lame passe.
7. **`?legacy=1`** sur les points 2 et 4 — en legacy, `selectionCandidates` rend
   `mounted` et ne passe PAS par ma boucle : c'est le contrôle croisé.
8. **Le pinceau de masque d'un ajustement** (voie R) : poser un masque, le
   déplacer, recharger — c'est le site que j'ai décidé de ne pas convertir.

---

## 9. Nettoyage

Serveurs 5324 et 5325 tués (le trap l'a fait aux deux blocs) ; **5173 intact**.
Jeton libéré par le trap vérifiant le propriétaire (vérifié : libre). Worktrees
`/tmp/wt-t2b2-t2` et `/tmp/wt-t2b2-t2-nu` — **les miens seulement** — retirés par
`git worktree remove`, JAMAIS `prune`. Les deux fichiers patchés sont gelés dans
`<scratchpad>/t2b2-t2-blobs/` pour que la garde puisse comparer sans rejouer le
patch, et le patch se ré-applique seul sur un `f0db539` vierge. Dépôt principal :
`git status` vide, HEAD `f0db539`, branche `vague10-theme`.
