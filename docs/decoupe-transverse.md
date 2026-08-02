# Découpe transverse — « le lasso respecté » et la gomme destructive

> **Décision de Reda, 2026-08-02** : « a et b donc les deux ». Le chantier
> complet, pas seulement la coupe oblique.
>
> Origine : deux constats de son gate manuel qui n'en font qu'un —
> **n°4** « le lasso n'est pas respecté » (la coupe sort perpendiculaire alors
> que son tracé était en diagonale) et **« la gomme est une gomme, effacé donc
> effacé, je ne vois pas pourquoi elle interagit encore avec d'autres »**.
> Dossier : `docs/gate-manuel-constats.md`.

## Ce que Reda a demandé, précisément

| | ce qu'il veut | état |
|---|---|---|
| **A** | la coupe **suit l'angle du lasso** au croisement (oblique), au lieu de sortir perpendiculaire | à faire |
| **B** | pouvoir prendre **la moitié d'un trait dans le sens de la longueur** (l'amincir) | à faire |

Les deux. Le chiffre de A seul aurait été « sous 8 h » ; A + B est le chantier
ci-dessous.

## L'ARBITRAGE D'ARCHITECTURE (arbitre du projet, 2026-08-02)

**Option retenue : D — la coupe transverse re-bakée en RUBAN.** Le morceau coupé
dans la largeur est une **ligne centrale offsettée + un rayon baké par point**,
c'est-à-dire un `StrokeRec` ORDINAIRE. On ne fabrique **jamais de polygone**.

### Pourquoi les autres options sont écartées

- **A. Polygone cuit** et **B. Trait + liste de clips rejoués à la
  tessellation** violent toutes deux la contrainte fondatrice du tessellateur —
  *un trait n'est jamais un polygone* (leçon n°1 : earcut INTERDIT sur tout
  contour de trait). B a de plus un coût qui **croît avec l'usage** (chaque
  coupe, chaque gomme ajoute un clip à rejouer à vie) et qui **retombe sur la
  frame de zoom**, l'instant précis où se joue la règle n°1 : un livelock
  déguisé.
- **C. Le depth reste le rendu, on matérialise tard** : le *quand* est juste,
  le *quoi* non. Et C laisse la gomme dans le document — la demande de Reda
  n'est alors pas à moitié satisfaite, elle n'est **pas** satisfaite.

### La géométrie qui rend D possible

Couper la largeur d'un ruban, c'est borner cross-section par cross-section
l'intervalle transverse `u ∈ [a(t), b(t)]`. L'union des disques de rayon
`(b−a)·r/2` centrés sur `c(t) + ((a+b)/2)·r·n(t)` **est** ce demi-ruban —
exactement sur un tronçon droit, à la courbure près en virage.

Donc la sortie est `(x, y, rayon)` par point : **déjà le format que
`splitStroke` consomme** (`SplitPiece.points`, triplets bakés). C'est la leçon
n°59 rejouée — figer la grandeur FINALE, pas une grandeur intermédiaire.

### Ce que ça coûte en persistance et en undo : RIEN

À prendre au pied de la lettre, et c'est l'argument décisif. Un morceau coupé en
travers est un trait baké ordinaire : `persist` écrit déjà
`points`/`brush`/`order`/`ox`/`oy` (**aucun champ neuf**), `history.ts` a déjà
l'op `split`, `encre.ts` ne bouge pas.

### Clipper2 : NON

`docs/comparatif-procreate.md` §3 arbitrage B affirmait que Clipper2 n'est
nécessaire que pour le remplissage de régions. **Incomplet, pas faux** : notre
cas est un TROISIÈME cas. Découper un outline à largeur variable exigerait
d'abord une **union** de centaines de primitives — parce que l'outline d'un
trait n'est **jamais** simple, pour deux raisons indépendantes :

1. un tracé qui se recroise donne un contour auto-intersectant (les zigzags de
   Reda sont le cas NOMINAL, pas le cas limite) ;
2. même sans croisement, l'offset **intérieur** d'un virage dont le rayon de
   courbure est inférieur au rayon de brosse **se replie en boucle**. Un zigzag
   rapide à grosse brosse produit systématiquement un contour auto-intersectant.

**D ne construit jamais de contour → jamais d'union → pas de Clipper2.**

## Ce qui est DÉJÀ payé (vérifié au code, deux fois)

Les deux murs qui avaient fait **reverter la 3F.1** de `main` en juillet
(leçon n°56) sont tombés :

- **la pression** — `bakeRadius` (`src/tessellate.ts:387-391`) gère
  explicitement `opts.bakedRadius` : « Déjà baké : copie. **Cas NOMINAL, pas une
  erreur** — recouper un morceau déjà découpé doit marcher » ;
- **l'ordre** — `allocateSplitOrders` (`src/order.ts:129-133`) rend
  `parentOrder` N fois : tous les morceaux héritent de l'ordre du parent.

Troisième acquis relevé par l'arbitre : **le LOD survit déjà à une découpe**, un
morceau baké repasse par `retessVisible` comme n'importe quel trait.

## L'OPTION E (clipper primitive par primitive) — proposée, DÉMOLIE, puis RÉCUPÉRÉE

J'ai proposé en cours de route une option E : puisqu'un trait est une soupe de
primitives CONVEXES, clipper chacune par le polygone (Sutherland-Hodgman) sans
jamais construire d'outline. **Théoriquement exacte** sur l'opaque — c'est de la
théorie des ensembles : `(∪ Pᵢ) ∩ C = ∪ (Pᵢ ∩ C)`.

**Trois raisons la disqualifient, toutes ancrées dans le dépôt :**

1. **Elle a DÉJÀ été mesurée fausse sur le translucide.** `netCut`
   (`src/tessellate.ts:56-71`) EST l'option E en miniature — un clip par
   demi-plan appliqué sommet par sommet. Sa doc porte le chiffre du
   2026-07-27 : « **1 264 px différents et un creux de 250 → 184** dans la
   colonne de coupure, contre 155 px et aucun creux sans tranchage ; **trois
   variantes écrites, aucune ne referme** ». Mécanisme exact, et ce n'est pas
   celui que je supposais : clipper **crée une arête là où il n'y en avait
   pas**, à l'intérieur du ruban ; cette arête est antialiasée donc à couverture
   partielle, et la primitive voisine qui la compléterait est **rejetée par le
   depth** (même `order`, test `LESS`). La couverture ne se referme jamais.
2. **Le coût est 5 à 15× au-dessus du budget**, parce que le nombre de
   primitives n'est PAS le nombre de points stockés : la spline subdivise
   jusqu'à 80 sub-points par segment et les disques montent à 96 segments — un
   zigzag de 300 points à ×100 donne **~7 800 disques + ~7 800 quads**. Soit
   15-60 ms par trait et par re-tessellation, contre ~4 ms disponibles. Et **le
   pire cas de E est exactement son cas d'usage** : dans une coupe
   LONGITUDINALE (la demande de Reda), le lasso longe le trait, donc **toutes**
   les primitives sont à cheval et le rejet par bbox ne sauve rien. C'est la
   leçon n°58 mot pour mot — la mesure au point de dimensionnement dirait « ça
   passe ».
3. **L'export SVG divergerait en silence** : `centerlineFor` alimente l'export
   vectoriel et déclare déjà ne pas porter les plans de coupe de `netCut`. Avec
   E, tout trait clippé s'exporterait **non clippé** — l'encre coupée
   réapparaîtrait dans le PDF.

**La doctrine du moteur, que E viole et que D respecte** : recouvrir
généreusement, partager l'`order`, laisser le depth dédupliquer. C'est pourquoi
la découpe actuelle ne fait pas de couture — un bout coupé **garde son disque**
(`src/tessellate.ts:889-901`), les morceaux se recouvrent d'un disque entier, et
un recouvrement est un pavé plein sans arête intérieure.

**CE QU'ON EN GARDE — E devient l'ORACLE du banc de T2.** Mauvaise
représentation, excellent algorithme, et exacte sur l'opaque : écrite en ~30
lignes, exécutée UNE FOIS, hors production, elle donne la **vérité géométrique**
contre laquelle mesurer le ruban de D. Sans elle, on ne saurait juger T2 qu'en
lisant des pixels — or ce dossier vient d'établir que quatre bancs successifs
ont validé un aperçu assombri de 40 % (leçon n°95). C'est la « sonde complice »
appliquée au bon endroit, et elle ne coûte rien puisqu'elle ne tourne jamais en
production.

## LES 8 TRANCHES

| # | contenu | banc | Reda teste ? |
|---|---|---|---|
| **T0** | **Oracle E** : Sutherland-Hodgman primitive × polygone, ~30 l., hors production, aucun appelant. | auto-test : un clip par demi-plan doit rendre le même résultat que `netCut` | non |
| **T1** | `sectionsTransverses(baked, polyLocal)` → intervalles `[a,b]` par point, en fraction du rayon. Fonction **pure**, aucun appelant. ✅ **LIVRÉE** (6/6 à l'auto-test) | lasso synthétique sur un ruban droit épais ; la **largeur prise** doit GLISSER sur une coupe oblique (0 → 0,28 → … → 2), là où une coupe perpendiculaire ne peut produire que 0 ou 2 | non (bit-identique par construction) |
| **T2** | `intervallesVersRubans(…)` → `SplitPiece[]` : composantes connexes le long de `t` (un intervalle qui se scinde, deux qui fusionnent), offset + rayon, **chevauchement δ** (doctrine `src/tessellate.ts:889-901` : recouvrir généreusement, laisser le depth dédupliquer). **Le cœur.** | **contre l'ORACLE T0**, pas contre des pixels : droit / virage serré opaque / virage serré **surligneur** / morsure au milieu. Bornes annoncées AVANT la mesure | non |
| **T3** | le lasso l'utilise : longitudinal PUIS transverse. Format inchangé donc `beginPreviewSplit`/`buildPreviewHost` intacts — ⚠️ leçon n°95, les meshes d'aperçu écrivent leur depth | **le cas de Reda** : demi-largeur d'un trait épais | **OUI — gate** |
| **T4** | `decoupeUtile` **re-dérivé** en grandeur transverse | le garde doit mordre sur une lamelle transverse et laisser passer une vraie demi-largeur | non |
| **T5** | les **JUMEAUX**, énumérés par la structure (leçon n°94) : `cutBakedByLine`, `couperAuxCiseaux`, `intervallesVersRuns` | compte des morceaux + embouts des DEUX côtés, aux 4 sites | **OUI** (la lame) |
| **T6** | hygiène : `strokeHitAt` vise la demi-épaisseur NOMINALE → ×2 trop indulgent sur un demi-ruban ; bbox `addStroke` | visée au bord d'un demi-trait | non |
| **T7** | **gomme destructive** : la bande depth reste PENDANT le geste, matérialisation **à la fin du geste**, budgetée, puis suppression de la bande | invariance visuelle **frame par frame** pendant la conversion | **OUI — gate** |

### La propriété qui rend T7 tenable

La bande de gomme et la coupe destructive sont **visuellement équivalentes**,
donc la conversion peut être **progressive et invisible** : un trait déjà
matérialisé qui repasse sous la bande encore vivante ne change pas d'un pixel
(idempotence). Le banc devient « l'écran est invariant frame par frame pendant
la conversion » — mesurable et falsifiable. Et **pas de second chemin de repli
non exercé** (leçon n°58) : le chemin unique est toujours bande →
matérialisation.

**Symptôme de Reda tracé pour le gate de T7** (2026-08-02, « le déplacement
d'une sélection se place toujours sous la gomme ») : déposer une sélection sur
une zone gommée fait mordre l'encre déposée par les bandes présentes à
l'arrivée — une gomme est aujourd'hui une bande VIVANTE qui mange tout trait
plus ancien passant dessous, où qu'il aille. Après T7, une zone gommée est une
zone VIDE, pas une zone piégée : le banc de T7 doit prouver « déposer sur une
zone anciennement gommée ne mord plus », et c'est LE test ressenti que Reda
refera.

> ⛔ **T7 ne doit JAMAIS découper pendant le `pointermove`.** Un dab de gomme est
> aujourd'hui O(1) (une bande) ; en destructif il devient O(traits × points) sur
> un chemin de geste à 120 Hz. C'est la raison d'être de la gomme par depth.

## LE CHIFFRE — 21 à 33 h

- **T0→T6 (« le lasso est respecté ») : 13-20 h**, dominées par **la dispersion
  sur les 4 fabricants de morceaux et la re-dérivation du garde d'arc** — pas
  par l'algorithmique (le balayage d'intervalles est la partie tranquille). Même
  profil de coût que la 8.8.
- **T7 (gomme destructive) : 8-14 h**, dominées par **la machinerie de différé,
  l'undo, les zones froides et les bandes sœurs multi-calques** — pas par la
  géométrie, déjà écrite en T2.
- **×1,4** si le banc du surligneur en virage serré tombe hors des bornes
  annoncées : il faudra subdiviser, donc rouvrir T2.

## RISQUE N°1 — le surligneur en virage serré

Quand le rayon de courbure passe sous le rayon de brosse, le morceau intérieur
**se replie**. Invisible en opaque (l'auto-recouvrement opaque l'est par
construction, leçon n°1) mais **assombrissant sur un surligneur** — la famille
des leçons 40-42, celle qui a coûté trois retours de Reda.

Confinement, dans l'ordre :
1. le repli est **à l'intérieur** de la silhouette d'origine : le défaut est une
   variation d'alpha, **jamais de forme** ;
2. banc obligatoire surligneur épais / virage serré / coupé dans la largeur,
   mesuré au pixel contre la vérité depth. Critère **honnête, PAS
   bit-identique** (l'approximation ne l'est pas) : « ≤ N px diffèrent, tous à
   moins de X px de la frontière », **N et X annoncés AVANT la mesure**
   (leçon n°78) ;
3. quand `r(t) > κ(t)⁻¹` sur un morceau intérieur : **subdiviser en `t`** plutôt
   qu'accepter le repli.

**Ce qui renverserait le verdict** : le delta pixel de T2 sur ce cas. S'il
produit un écart que Reda voit, D perd son argument central et on replie sur
« matérialiser en polygone **le seul morceau manipulé** », avec perte de LOD
bornée par une re-cuisson à la dérive de zoom (ce que `retessPreview` fait
déjà). **Repli, pas plan A.**

## À TRANCHER EN COURS DE ROUTE (pas maintenant)

1. **Collision avec les booléens de sélection** (avant T3) —
   `runsVersIntervalles`/`intervallesVersRuns` modélisent une sélection
   partielle comme des **intervalles 1D le long du tracé**. Une coupe transverse
   n'est **pas encodable** là-dedans. À décider explicitement, pas à découvrir :
   soit on matérialise avant tout ⇧-lasso, soit un parent à aperçu transverse
   est repris ENTIER.
2. **Sémantique de la gomme après T7** (avec T7, pas après) : un ⌘Z par geste ?
   traverse-t-elle toujours les calques ? garde-t-on `?legacy=1` (gomme inerte
   par construction) ?
3. **La gomme par NIVEAU DE ZOOM** (`comparatif-procreate.md` item D) : une
   gomme destructive détruit du micro-détail invisible **sans retour hors ⌘Z**,
   là où la bande depth était réversible. À arbitrer **avec** T7.
4. **Le MUR n°4 (`netCut` sur translucide) est LE MÊME mur** que celui qui
   disqualifie E — `src/tessellate.ts:70` le dit « limite CONNUE, arbitrage de
   Reda en attente » depuis le 2026-07-27. Les deux arbitrages n'en font qu'un
   et **se posent ensemble** : que doit faire une coupe nette sur de l'encre
   translucide, sachant que trancher la géométrie y crée une couture claire que
   trois variantes n'ont pas su refermer ?

## DÉCISIONS ISSUES DE LA GARDE DE T2 (2026-08-02)

1. **Les booléens de sélection : MATÉRIALISER AVANT.** `runsVersIntervalles`
   suppose une partition ordonnée le long du tracé ; des rubans transverses
   coexistent au même `t` et leurs arcs somment à ~2×. Le chemin est atteignable
   sans rien changer (⇧-lasso → `composerEtats` → re-découpe LONGITUDINALE
   silencieuse). Décision, sur recommandation de la garde : **tout aperçu
   transverse est matérialisé avant toute opération booléenne.** À câbler en T3.
2. **L'HALTÈRE de `capRond`, assumé et chiffré.** Sur une coupe longitudinale
   d'un trait SANS fuseau, chaque demi-ruban porte un disque de diamètre PLEIN à
   chaque bout vrai. Le chiffre, pas le mot : sur le Surligneur par défaut
   (size 22, taper 0 — son cas NOMINAL), couper en deux dans la longueur donne
   deux morceaux au corps de **11 px** portant chacun deux bulbes de **22 px**.
   L'alternative « disque au seul ruban contenant u=0 » casserait
   l'AUTOSUFFISANCE des morceaux (un reste déplacé seul laisserait un trou au
   bout du trait). Repli si Reda refuse le bulbe au gate T3 : **2-3 points d'arc
   de calotte par ruban, sur SON offset, à rayon décroissant** — autonome,
   jamais la largeur du parent, strictement meilleur que l'amputation et que le
   bulbe (piste garde, non faite). **À juger par Reda au gate T3, surligneur.**
3. **Le coût, mesuré par la garde** (node, cette machine) : ×5 à ×10 le clip
   longitudinal par trait à cheval (2,7 → 9,6 ms selon lasso/trait), ~85 % dans
   la bissection. Deux gardes à poser en T3 : le plafond `PREVIEW_MAX` se teste
   AVANT de payer le clip (aujourd'hui après) ; et l'optimisation « frontière
   sans bissection via `segPolyCrossings` sur la ligne centrale » reste en
   réserve si le pointerup gèle sur l'Air 8 Go.
4. **n=1 (tap)** : `rubansDepuisSections` rend `[]` — le garde amont
   `n < 2 → trait entier` (main.ts) doit survivre en T3, il n'y a AUCUN filet
   dans T2.
5. **Deux défauts A/B fermés avec assertions directes au banc** : le point de
   frontière porte l'intervalle du côté où il EXISTE (jamais le repli « largeur
   nulle » → pointe), et la bissection du DEHORS teste le COMPLÉMENT (sinon le
   reste débordait à pleine largeur dans la sélection — visible au premier
   déplacement). Ils se COMPENSAIENT dans la métrique de silhouette : leçon de
   banc — une métrique d'union est aveugle à une paire de défauts symétriques ;
   il faut aussi mesurer CHAQUE moitié (rayon de frontière, position de fin).

## Journal

- **2026-08-02** — plan écrit, décision « a et b » de Reda, arbitrage
  d'architecture rendu. T1 en cours.
