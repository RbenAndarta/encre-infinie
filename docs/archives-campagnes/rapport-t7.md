# T7 — LA GOMME DESTRUCTIVE (rapport AU FIL DE L'EAU)

Worktree `wt-t7` = `146b1a3` + `t6.patch`. Charge relevée avant chaque mesure.
**Ce rapport s'écrit pendant le travail** : les sections datées sont acquises,
la dernière dit où j'en suis.

---

## ÉTAPE 1 — LE MAILLON QUI MANQUAIT : LA BANDE EN POLYGONE ✅

*(acquis, auto-test VERT)*

### Le problème, posé avant d'être résolu

Toute la machine de découpe transverse (T1→T5) prend un **POLYGONE** de coupe :
`sectionsTransverses`, `rubansDepuisSections`, `planFaisable`, le garde. La
gomme, elle, doit couper selon une **BANDE** — un tracé épais. Rien dans le
dépôt ne convertit l'un en l'autre : le tessellateur émet des quads et des
disques (leçon n°1), pas un contour.

**Deux routes, et le choix n'est pas de la paresse :**

1. généraliser toute la chaîne sur une « région » abstraite (polygone OU bande),
   avec trois primitives à réécrire pour la bande (`pointInPoly`,
   `disqueTouchePoly`, `segPolyCrossings`) ;
2. rendre la bande **sous forme de polygone**, et ne toucher à rien d'autre.

**J'ai pris la 2.** La route 1 duplique la décision de coupe en deux
implémentations qui devraient rester d'accord pour toujours — c'est le mode
d'erreur n°66/94, celui qui a coûté 427 px d'encre à la lame il y a trois
heures. La route 2 garde **une seule** géométrie de coupe : déjà mesurée, déjà
gardée, déjà bornée.

### Ce qui est écrit — `src/transverse.ts`, +2 fonctions exportées

- **`contourDeBande(baked)`** — le bord gauche dans le sens du tracé, un
  demi-tour d'embout, le bord droit à l'envers, un demi-tour d'embout. Les
  normales viennent de **`normaleEn`, LA MÊME** que celle qui décide des
  sections : les deux lectures de « en travers de quoi ? » ne peuvent pas
  diverger. `EMBOUT_SEGMENTS = 12` (flèche de corde 0,85 % du rayon, sourcé
  contre ce que le tessellateur s'autorise déjà).
- **`dansLaBande(baked, x, y)`** — l'ORACLE : l'appartenance exacte à l'union
  des capsules. **Aucun appelant en production**, il n'existe que pour que
  l'écart soit MESURÉ au lieu d'être supposé petit.

### Les deux bornes, ANNONCÉES AVANT LA MESURE (leçon n°78)

Elles ne disent pas la même chose parce que les deux régimes ne sont pas
comparables :

1. **courbure DOUCE** — le polygone est une approximation de corde, l'écart est
   un liseré : **0 désaccord à plus de 2 % du rayon** de la frontière ;
2. **virage SERRÉ** (rayon de courbure < rayon de bande) — le bord intérieur se
   REPLIE, `pointInPoly` compte le repli comme dehors, des désaccords francs
   apparaissent. La borne n'est donc pas leur nombre mais **leur SENS** :
   **100 % doivent être « moins manger »**. La gomme peut LAISSER de l'encre
   qu'elle aurait dû manger ; elle n'a jamais le droit d'en MANGER qu'elle n'a
   pas couverte. Pour un geste destructif, c'est la seule asymétrie tolérable.

### La mesure — `__encre.bandeTest()`, 4/4 VERT

| cas | attendu | obtenu |
|---|---|---|
| bande DROITE | 0 désaccord à > 2 % du bord | 92 / 3 729 sondes, **0 loin du bord** |
| courbure DOUCE (Rc = 4 R) | idem | 7 / 8 136, **0 loin** |
| **virage SERRÉ (Rc = R/2)** | 100 % « moins manger » | 7 désaccords : **7 moins-manger · 0 PLUS-MANGER** |
| gomme POSÉE sans bouger | un disque fermé | 24 sommets · 12 désaccords, **0 loin** |

### ⚠️ CE QUE L'AUTO-TEST A ATTRAPÉ, ET CE QUE ÇA ENSEIGNE

Ma première version calculait le sens de l'arc d'embout en ramenant l'écart des
deux angles de bord dans (−π, π]. **Sur une bande DROITE cet écart vaut
exactement ±π** : la normalisation choisissait alors le mauvais côté et l'arc
repartait À L'INTÉRIEUR de la bande. Mesuré : **702 désaccords sur 3 729 sondes,
dont 598 LOIN du bord** — un défaut structurel, pas un liseré.

**Et le cas du virage serré PASSAIT pendant ce temps-là** (407 moins-manger,
0 plus-manger). Un cas vert ne valide pas le code : c'est le cas le plus SIMPLE
qui a trouvé le défaut, pas le plus tordu. La correction ne déduit plus le sens,
elle le DÉMONTRE : `normaleEn` rend la tangente tournée d'un quart de tour
direct, donc tourner de −π/2 depuis `+n` redonne `+t` — **les deux embouts se
balaient dans le sens horaire**, et ça se prouve au lieu de se deviner.

---

## ÉTAPE 2 — LA MATÉRIALISATION ✅ (le cœur tourne, et il est mesuré)

*(acquis)*

### La décision de conception, et elle s'écarte de la lettre du dossier

Le dossier décrit « la bande reste PENDANT le geste, matérialisation à la fin,
**puis suppression de la bande** ». **Je ne crée jamais la bande.**

Ce n'est pas un raccourci : pendant le geste, la bande n'existe **que comme
APERÇU** (`liveEraseMesh`), jamais comme trait du document. Ne pas la créer au
relâché est donc strictement équivalent au fait de la créer puis de la
supprimer — **avec une propriété de plus** : il n'existe aucun instant où le
document contient une bande que l'undo devrait savoir ne pas ressusciter. Ça
supprime d'un coup la machinerie de différé, son drapeau et toute sa surface de
leçon n°49.

**Le prix, et il est réel** : la conversion n'est plus progressive, donc le banc
« l'écran est invariant frame par frame pendant la conversion » n'a plus d'objet.
Il est remplacé par une mesure plus directe et plus dure — **le même geste sur
les deux mécanismes doit rendre la même image** (§ équivalence ci-dessous).
**À toi de dire si tu veux la lettre du dossier à la place.**

### Le chemin, et ses trois refus NOMMÉS

`planifierGomme` calcule tout AVANT de toucher au document (même doctrine
qu'`appliquerBooleen` : on calcule, on décide, on applique — décider en cours de
boucle laisserait un document à moitié découpé et à moitié couvert d'une bande).
Elle refuse, et **chaque refus dit sa cause** :

| refus | pourquoi | ce qui se passe |
|---|---|---|
| `legacy` | pas de champ, donc pas de depth : la gomme y est déjà inerte | bande, comme aujourd'hui |
| **épaisseur verrouillée** | son rayon est mis à l'échelle AU RENDU, donc la largeur vue n'est pas celle de la géométrie locale — **le MÊME refus que le lasso**, pour la même raison d'unités | bande |
| **budget** (`GOMME_BUDGET_TRAITS = 64`) | le relâché est le seul moment où l'utilisateur attend ; 64 est le chiffre de `PREVIEW_MAX`, la borne que le lasso s'impose déjà | bande |

Ce n'est pas un repli inventé pour l'occasion (leçon n°58) : c'est le chemin de
production d'aujourd'hui, exercé par tout document `?legacy=1` et par tout trait
à épaisseur verrouillée.

**La portée est EXACTEMENT celle d'aujourd'hui** (arbitrage 2) : `porteeGomme`,
`estVerrouille` (verrou par trait de la lame 2 ET verrou de calque). Une gomme
qui changerait de portée en changeant de mécanisme serait deux corrections dans
un diff.

**Un seul pas d'undo** (arbitrage 1) : un `batch` de `{split}` + `{erase}`.
`splitStroke` est bit-réversible — c'est sa raison d'être.

### LA MESURE — la gomme découpe, et ⌘Z rend tout

Trait au pinceau 32, gomme 40 en travers :

| | avant | après gomme | après ⌘Z |
|---|---|---|---|
| encre (export) | 26 159 | **23 663** (−2 496, **−9,54 %**) | **26 159** |
| **empreinte de FORME** | `89a23b27` | `1d1e6297` | **`89a23b27`** |
| empreinte DOCUMENT | `b0ac2ccc` | — | **`b0ac2ccc`** |
| bandes au document | 0 | **0** | 0 |
| bilan | — | `materialisee:true · coupes:1 · avales:0` | — |

**⌘Z restaure AU PIXEL et le document AU BIT.**

### ⚠️ LE PIÈGE D'INSTRUMENT QUI A FAILLI ME FAIRE ÉCRIRE UNE RÉGRESSION

Ma première mesure de l'undo lisait l'écran (`extract.pixels` sur le stage) et
rendait **+284 px après ⌘Z**. J'ai d'abord cherché un défaut : contrôle de
stabilité dans le temps (l'encre d'un trait ne bouge pas d'un pixel en 3 s),
attribution contre les CISEAUX (**Δ 0 px**, donc le défaut semblait bien être le
mien), localisation des pixels (x ∈ [279,360], y ∈ [139,179] — **sous** le
trait, sur le passage de la gomme).

**C'était l'anneau du CURSEUR de gomme.** L'outil gomme reste sélectionné après
le geste, son cercle de taille est dessiné à l'écran, et mon instrument comptait
tout pixel non-papier. Les Ciseaux n'ont pas d'anneau — d'où le « Δ 0 » qui
accusait mon chemin.

L'instrument juste est l'**EXPORT** (`exporter({cadre:'vue'})`), qui rend le
DOCUMENT : ni curseur, ni fondu, ni teinte de sélection. C'est celui de la garde
de T5, et j'aurais dû y aller directement. Avec lui, l'undo est exact.

### L'ÉQUIVALENCE VISUELLE — mesurée entre les deux mécanismes

Même document, même geste de gomme, sur le témoin (bande) et sur T7 (découpe) :

| | témoin (bande depth) | T7 (découpe) |
|---|---|---|
| encre après la gomme | 49 718 | **49 822** |
| bandes au document | **1** | **0** |

**Écart : 104 px sur ~50 000, soit 0,21 %** — le liseré du polygone d'approche,
du bon ordre de grandeur que l'auto-test annonçait. Les deux mécanismes rendent
bien la même image.

### LE TEST DE REDA — et son témoin qui mord

« Déposer une sélection sur une zone anciennement gommée. » Trait haut gommé au
milieu, puis trait bas lassoté et glissé SUR la zone gommée :

| | encre finale dans la fenêtre |
|---|---|
| **témoin (avant T7)** | **23 559** — la bande est toujours vivante et **mord le trait qui arrive** : l'encoche reste creuse |
| **T7** | **26 159** — la zone est VIDE, l'encre déposée la remplit |

**+2 600 px d'écart**, à comparer aux **2 496 px** que la gomme avait creusés au
geste précédent — **du même ORDRE, pas identiques** : 104 px les séparent, soit
4,2 %, et c'est le même ordre de grandeur que le liseré d'équivalence mesuré plus
haut (104 px, 0,21 %). J'avais écrit « exactement la taille de l'encoche », ce
qui surdit. C'est le symptôme de Reda, mesuré, avec le témoin qui le reproduit.

## ÉTAPE 3 — LE BANC, LES REFUS, LE COÛT ✅

*(acquis)*

### `banc:gomme-destructive` NEUF — 13 OK · 0 KO · 3 CP tombées

**TROIS INSTRUMENTS, et aucun n'est déductible d'un autre** — parce qu'une gomme
destructive et une bande de profondeur RENDENT LA MÊME IMAGE, ce qui rend le
succès de cette tranche invisible à l'écran :
- le **DOCUMENT** (`strokes`, `galerieDoc().empreinte`) : reste-t-il une bande ?
- le **BILAN** (`__encre.gomme()`) : la matérialisation a-t-elle tourné, et
  sinon POURQUOI ? Sans lui, un build où T7 serait mort passerait tous les cas
  d'image — c'est le piège de `f9b7305` ;
- le **PIXEL**, par l'EXPORT et jamais par l'écran (cf. l'anneau de curseur).

| ce que le banc affirme | mesuré |
|---|---|
| la gomme retire de l'encre pour de bon | 26 159 → **23 663** px (**−9,54 %**) |
| et ne laisse **AUCUNE BANDE** — le trait est découpé | bandes **0** · bakés **2** |
| le bilan le dit | `materialisee:true · coupes:1 · ms:5,6` |
| ⌘Z rend le **DOCUMENT** au bit | bakés 0 · bandes 0 |
| …et l'**image** au pixel | empreinte `ea3022c3` → **`ea3022c3`** |
| **LE TEST DE REDA** | encoche **1 938 → 4 386 px (+2 448)** après le dépôt |
| refus 1 · épaisseur verrouillée | `refus:"épaisseur verrouillée"` · **1 bande** |
| refus 2 · `?legacy=1` | `refus:"legacy"` · **1 bande** |
| la RAFALE — 20 traits d'un geste | coupes **20** · bandes 0 · bakés **40** |
| et son BUDGET | **7,3 ms** pour 20 traits (borne annoncée **50**) |

### LE SABOTAGE — le build d'AVANT T7, et il est éloquent

`146b1a3 + t6.patch`, serveur dédié : **6 OK · 7 KO · 2 CP complaisantes**.

Le chiffre qui dit tout : sur le build d'avant, l'encoche passe de **1 836 px à
1 836 px (+0)** quand on dépose un trait dessus. **La bande mord exactement
l'encre qui arrive.** C'est le symptôme de Reda, reproduit au pixel, par le
mécanisme qu'on remplace.

### LE COÛT, mesuré au MOTEUR (`gomme().ms`, jumeau de `coutLasso.ms`)

| traits mordus | 1 | 10 | 20 |
|---|---|---|---|
| coût du relâché | **5,0 ms** | **6,2 ms** | **9,1 ms** |

Refus : **0,1 à 0,3 ms**. La borne annoncée avant la mesure était 50 ms — moitié
de ce que le lasso se donne pour le même travail. On est à un facteur 5 dessous.

*(Le temps mural d'un geste au banc — ~1 130 ms — n'est PAS un coût : il contient
mes attentes de frames et les millisecondes réelles du fondu. Le seul chiffre de
coût est celui du moteur.)*

## NON-RÉGRESSION

`npx tsc --noEmit` vert · `npm run build` ✓ 2,06 s · séquence `t6.patch` puis
`t7.patch` vérifiée sur un worktree neuf de `146b1a3`, tsc vert sur l'arbre
reconstruit.

| banc | résultat |
|---|---|
| `banc:gomme-destructive` **NEUF** | **13 OK · 0 KO · 3 CP** |
| `banc:visee` (T6) | 10 OK · 0 KO · 2 CP |
| `banc:verrou-gomme` | 10 OK · 0 KO · 2 CP |
| `banc:gomme-ordre` | 5 OK · 0 KO · 1 CP |
| `banc:visee-calques` | 7 OK · 0 KO · 2 CP |
| `banc:t3` | 11 OK · 0 KO · 3 CP |
| `banc:cout-lasso` | 6 OK · 0 KO · 2 CP |

## AUTO-CHECKLIST §2

1. **Unités (n°50)** — trois repères, et le transport est explicite à chaque
   passage. La bande est bakée dans SON repère local (px de dessin à son
   `drawZoom`) ; le contour y naît ; il est porté en MONDE une seule fois
   (`ox + x / dz`) ; puis dans le repère de CHAQUE trait cible
   (`(w − originX) × drawZoom`). ⚠️ Le repère d'un trait est aligné sur le
   MONDE, pas sur l'écran : contrairement à `polyToStrokeLocal` il n'y a pas de
   rotation à conjuguer, et c'est écrit au site. Le refus « épaisseur
   verrouillée » EST une décision d'unités, la même que celle du lasso.
2. **État transitoire (n°49)** — **aucun drapeau ajouté**, et c'est la
   conséquence directe du choix de ne pas différer. `gommeBilan` est un rapport
   du dernier geste (comme `lameBilan`), pas un état de geste : rien ne le lit
   pour décider quoi que ce soit.
   ⚠️ **ET CE QUE J'AVAIS ÉCRIT ICI ÉTAIT FAUX, corrigé.** J'affirmais qu'un
   geste avorté ne matérialise rien parce que `cancelStroke` n'appelle pas
   `endStroke`. C'est vrai de `cancelStroke` — et **seuls Échap et le second
   doigt y passent**. `pointercancel` et `blur` prennent `abortGestures`, qui
   FINIT par `endStroke` : **la matérialisation destructive TOURNE sur ces deux
   sorties**. C'était une vérification qui n'avait pas eu lieu (constat de la
   garde d'intégrité). Le comportement, lui, est en PARITÉ : avant la tranche,
   `endStroke` posait la bande sur ces mêmes sorties, donc l'effacement
   s'appliquait déjà, et le geste reste UN pas d'undo.
3. **TDZ (n°11)** — sans objet : rien d'ajouté à `clearSelection` ni à un
   callback de `tools.install`. `planifierGomme` et `appliquerGomme` sont des
   `function` de module, hoistées, déclarées au-dessus de leur unique appelant.
4. **Boucle de fond (n°33/50)** — sans objet, et par CONSTRUCTION : la
   matérialisation est un one-shot au relâché, jamais une file, jamais un
   ré-armement. Déroulé « après convergence + 1 coup de gomme » : les morceaux
   entrent par `addStroke` comme n'importe quel trait, le parent sort par
   `removeStroke`, et rien ne se ré-arme. **C'est le différé du dossier qui
   aurait ouvert ce risque — et c'est une raison de plus de ne pas l'avoir
   pris.**
5. **Fondu et geste (n°47/41)** — les morceaux NAISSENT, donc ils ont droit au
   fondu d'apparition comme tout trait neuf. Rien ne se DÉPLACE et rien ne
   revient d'un undo par un chemin à fondu : l'undo passe par la restauration de
   `split`, celle des Ciseaux et du lasso. ⚠️ Toutes les mesures de ce rapport
   attendent des **millisecondes RÉELLES** (`setTimeout`), pas des frames — et
   un contrôle a vérifié que l'encre d'un trait est stable à 3 s.
6. **Vérité document vs rendu (n°48/43)** — les trois instruments sont nommés et
   jamais l'un pour l'autre. « Il ne reste plus de bande » se prouve sur
   `strokes[]`, jamais sur l'écran (les deux mécanismes rendent la même image).
   Les seuils sont atteignables : 9,54 % contre un seuil de 5 %, +2 448 px
   contre 1 000, 7,3 ms contre 50.

## RISQUES & QUESTIONS OUVERTES

- ⚠️ **L'ÉCART À LA LETTRE DU DOSSIER** (§ étape 2) : je ne crée jamais la
  bande, donc pas de conversion progressive, donc pas de banc d'invariance frame
  par frame. Remplacé par l'équivalence mesurée entre les deux mécanismes
  (0,21 %). **C'est le point à arbitrer.**
- **Le virage SERRÉ laisse un îlot d'encre.** Quand le rayon de courbure passe
  sous le rayon de la gomme, le bord intérieur du contour se replie et
  `pointInPoly` compte le repli comme dehors : la gomme laisse un peu d'encre au
  creux du virage. **Mesuré, borné et du bon côté** (7 désaccords, tous
  « moins-manger », 0 « plus-manger ») — mais c'est un défaut VISIBLE si Reda
  fait une boucle serrée à la gomme. Il n'est pas dans le banc de la gomme, il
  est dans l'auto-test du contour.
- **Non mesuré : le MULTI-CALQUES.** `eraseScope` est passé à `planifierGomme`
  et la portée est filtrée, mais je n'ai pas joué le geste « gomme tous calques »
  sur un document à plusieurs calques. C'est le trou le plus important de ce
  rapport.
- **Non mesuré : `?seed=8000` dense**, donc le refus « budget » n'est exercé
  par aucun cas — les deux autres refus le sont. Un refus non exercé est un
  chemin en attente (leçon n°58).
- **Non mesuré : le TRANSLUCIDE.** La découpe transverse épargne l'encre
  translucide (mur n°4) ; je n'ai pas vérifié ce que la gomme fait d'un
  surligneur. Si elle le laisse intact sans le dire, c'est un refus muet.
- **Non mesuré : la persistance.** `persist.schedulePending()` est appelé comme
  les Ciseaux le font, mais je n'ai pas rechargé un document après un coup de
  gomme destructif.
- **`avales` n'a jamais été exercé** : aucune de mes scènes n'a de trait
  entièrement recouvert par la bande. Le chemin existe et est écrit, il n'est
  pas mesuré.

1. le banc en fichier (`banc-gomme-destructive.mjs`) : les mesures ci-dessus en
   cas assertés, avec leurs sabotages ;
2. la rafale (gommer beaucoup de traits d'un geste) et le budget CHIFFRÉ ;
3. le multi-calques (la portée `eraseScope` traverse-t-elle bien ?) ;
4. `?seed=8000` dense, et `?legacy=1` (le refus doit tenir) ;
5. les sorties de geste (n°49) : `pointercancel`, blur, Échap, second doigt —
   la matérialisation ne doit pas tourner sur un geste avorté.

Ce qu'il reste, dans l'ordre où je le prends :
1. le transport de repère bande-local → monde → cible-local (jumeau de
   `polyToStrokeLocal`, qui part de l'ÉCRAN) ;
2. la découpe d'UN trait mordu : sections → rubans → on garde les rubans
   `!inside`, `splitStroke` fait le reste (order, groupe, plans hérités) ;
3. la suppression de la bande, et l'op d'historique UNIQUE du geste ;
4. le budget du relâché + le différé, avec son drapeau et **toutes** ses sorties
   (n°49) ;
5. les bancs : invariance frame par frame, le test de Reda, ⌘Z bit-exact, le
   budget chiffré, la rafale, le multi-calques, `?seed=8000`, les sabotages.


---
---

# ÉTAPE 4 — LE GARDE-FOU DU TRANSPORT, ET LES BANDES ANCIENNES

*(après tes deux retours)*

## 1. LES DEUX TRANSPORTS : ILS NE PARTAGENT PAS LEUR CODE, ILS PARTAGENT UN TEST

Tu demandais de partager le cœur monde → cible-local si c'était possible, et
d'écrire pourquoi sinon, **avec le test qui crierait**. Réponse : **le partage
est partiel, et la moitié qui ne se partage pas a deux raisons mesurables.**

- **Ce qui est partagé** : `mondeVersStrokeLocal(s, monde)` est extrait, nommé, et
  c'est la gomme qui l'emploie.
- **Ce qui ne l'est PAS** : `polyToStrokeLocal` (le LASSO) part de l'ÉCRAN. Il
  pourrait composer écran → monde → local, mais :
  1. **la bit-identité** — il plie les deux étapes en une expression, et son
     commentaire atteste qu'à angle 0 il rend `(poly[i] − osx) · inv` AU BIT.
     Passer par un monde intermédiaire changerait l'ordre des opérations
     flottantes, donc le dernier bit, donc la géométrie de TOUTES les coupes au
     lasso ;
  2. **l'allocation** — il est appelé PAR CANDIDAT À CHEVAL au relâché ; un
     tableau monde intermédiaire par candidat est exactement le coût que la
     classification en écran a été écrite pour supprimer (~96 Mo transitoires
     par geste, mesuré avant moi).

**LE TEST QUI CRIERAIT — `__encre.transportTest()`** : le MÊME polygone monde
passe par les deux routes et les résultats doivent coïncider. Mesuré :

| caméra | pire écart |
|---|---|
| au repos | **2,8 × 10⁻¹⁴ px** |
| zoom ×3 | **2,8 × 10⁻¹⁴ px** |
| **canevas TOURNÉ 37°** | **5,7 × 10⁻¹⁴ px** |

Tolérance **1 × 10⁻⁶** px de dessin — très en dessous de ce qu'un pixel montre,
très au-dessus du bruit d'arrondi. Les deux jumeaux ne partagent pas leur code ;
ils partagent une contrainte qui les oblige à rester d'accord.

## 2. LES BANDES ANCIENNES — ton défaut, appliqué, mesuré et versé au dossier

Ta décision par défaut est prise telle quelle : **pas de matérialisation au
chargement**, les bandes anciennes restent vivantes, **et c'est écrit**.

- **au code** : un encadré dans le doc-comment de `planifierGomme` dit ce qui se
  passe, pourquoi (« muter un document à l'ouverture — sans geste, donc sans pas
  d'undo naturel, avec l'autosave derrière — est la classe de risque qu'on ne
  prend pas »), et que **les deux mondes coexistent, la frontière étant le
  moment du GESTE et non celui du document** ;
- **au banc** : un cas neuf, et il MESURE la frontière au lieu de la supposer.
  La bande de test est fabriquée par le chemin de production qui en crée
  encore — le refus « épaisseur verrouillée » — donc c'est la MÊME bande, au
  même mécanisme, que celles des vieux documents. Pas une contrefaçon.

| | l'encre dans l'encoche, après y avoir déposé un trait |
|---|---|
| zone gommée **APRÈS** la tranche | **+2 448 px** — elle se remplit |
| zone gommée **AVANT** (bande vivante) | **+0 px** — elle mord exactement |
| **écart entre les deux mondes** | **2 448 px**, et un cas l'asserte |

Le cas de la frontière est une POLARITÉ (n°117) : sans lui, un build où la gomme
neuve serait cassée montrerait deux encoches également creuses et les deux cas
passeraient.

⚠️ **Et un défaut de banc que ce cas a créé, corrigé** : ma contre-preuve n°1
lisait `bandes` à la FIN du banc. Le cas des bandes anciennes en laisse une
vivante — la contre-preuve est devenue **complaisante** sans qu'aucune ligne de
production n'ait changé. Elle capture désormais l'état **du cas qu'elle
conteste**. Une contre-preuve doit porter sur sa mesure, pas sur l'état du monde
à l'instant où on la formule.

- **au dossier de gate** : § 2.4, une question nommée avec ses deux chiffres et
  sa case à cocher — « veux-tu une action explicite *assainir les gommes
  anciennes*, avec son pas d'undo et son budget ? ». Plus la ligne T7 au § 1.4
  et la réserve chiffrée au § 4.4.

**Ce que je n'implémente pas sans ton retour** (tu l'avais demandé) : la
matérialisation AU PREMIER GESTE qui touche la zone. Elle serait meilleure que
le bouton — elle vit dans le flux d'un geste, donc avec un pas d'undo naturel —
mais elle coûte un chemin de plus dans `planifierGomme` (les bandes deviennent
des candidates à convertir, pas seulement un obstacle), un budget à part, et
surtout **elle rend le résultat d'un geste dépendant de ce qu'il rencontre** :
gommer au même endroit deux fois ne ferait pas la même chose la première fois
que la seconde. C'est décidable, ce n'est pas gratuit.

## 3. LE BANC FINAL — 16 OK · 0 KO · 3 CP tombées

Sabotage (le build d'AVANT T7, serveur dédié) : **7 OK · 9 KO**.

`t7.patch` re-figé (1 318 l.), séquence `t6.patch` → `t7.patch` vérifiée sur un
worktree neuf de `146b1a3`, tsc vert, `npm run build` ✓.


---
---

# ÉTAPE 5 — LES CINQ NON-MESURÉS, FERMÉS

Ils sont fermés dans l'ordre demandé. **Deux ont trouvé quelque chose**, et l'un
des deux a imposé un correctif.

## 1 · MULTI-CALQUES — PASSE, et la portée décide bien

Trois calques, un trait sur chacun, la bande traverse les trois :

| réglage de portée | traits coupés | ⌘Z |
|---|---|---|
| **calque ACTIF** | **1** — seulement le sien | empreinte de document **AU BIT** |
| **TOUS calques** | **3** — un par calque | empreinte de document **AU BIT** |

Deux cas de banc, et c'est une POLARITÉ (n°117) : sans le second, un build qui
ignorerait la portée couperait les trois dans les deux réglages et le premier cas
seul ne le dirait pas. Coût : 2,3 ms dans les deux cas.

## 2 · `?seed=8000` — LE REFUS « BUDGET » EST EXERCÉ

Il ne l'était par aucun cas, donc c'était un chemin en attente (n°58). Il fallait
une VRAIE planche dense ET un dézoom suffisant :

| zoom | ce que la gomme rencontre | verdict |
|---|---|---|
| 0,25 | 15 traits | **matérialise** (9 coupes, 6 avalés, 8,2 ms) |
| **0,08** | **144 candidats** | **`refus: "budget (144 > 64)"`**, bande gardée |
| **0,03** | **1 016 candidats** | **`refus: "budget (1016 > 64)"`**, bande gardée |

Le refus **CHIFFRE sa cause** — pas un booléen, le nombre réel de candidats
contre la borne. Cas de banc à `zoom 0,08` : `budget (97 > 64)`.

Et le coût sur planche dense quand ça passe : **8,2 ms** pour 15 traits, contre
une borne annoncée de 50.

## 3 · TRANSLUCIDE — ⚠️ IL A FALLU UN CORRECTIF, ET C'EST UNE CAPTURE QUI L'A IMPOSÉ

**Avant ce correctif, la gomme COUPAIT le surligneur** (`materialisee: true`,
2 morceaux bakés). Ma mesure de luminance disait « pas d'assombrissement » —
min 46 avant, min 46 après — **et elle avait raison sur la question qu'elle
posait, tout en ratant le défaut.**

**L'image l'a montré** : le mécanisme de BANDE laisse une encoche à **bords
DROITS** ; la découpe laissait un bout **BOMBÉ** d'un côté et **CREUSÉ** de
l'autre. C'est le mur n°4 — `netCut` est conditionné à `alpha >= 1`, donc les
morceaux d'un translucide gardent des embouts RONDS — et c'est la famille du
constat n°21, celui qui a coûté trois retours de Reda.

**Correctif : un quatrième refus nommé, `translucide`.** Il porte sur le GESTE
ENTIER et pas sur le seul trait : épargner le surligneur individuellement le
laisserait INTACT sous une gomme qui vient de passer dessus, c'est-à-dire un
geste qui rate sous les yeux de l'utilisateur. La bande efface tout, l'opaque
comme le translucide, **exactement comme avant cette tranche**. Vérifié à la
capture : le surligneur gommé rend maintenant **la même image que le témoin**.

**La lame refusait déjà le translucide pour cette raison** (`lameBilan.
translucides`) — ⚠️ **mais PAS de la même façon, et je l'avais dit trop vite.**
La lame refuse **PAR TRAIT** : elle épargne le surligneur et coupe les traits
opaques du même geste. La gomme refuse **LE GESTE ENTIER**, et il le faut :
épargner le seul surligneur le laisserait intact sous une gomme qui vient de
passer dessus, alors qu'une lame qui saute un trait ne promet rien sur lui. Les
deux outils partagent la CAUSE (le mur n°4), pas la PORTÉE du refus. Le jour où
le mur tombera, les deux lignes tomberont ensemble.

## 4 · PERSISTANCE — PASSE

Contexte de navigateur NEUF, donc IndexedDB **vierge et éphémère** : le document
de Reda n'est jamais touché, et c'est ce qui rend ce test jouable sans `?seed=`.

| | |
|---|---|
| après le coup de gomme | 2 traits, 0 bande, 2 bakés, empreinte `6855f87b` |
| **après RECHARGEMENT** | 2 traits, 0 bande, 2 bakés, empreinte **`6855f87b`** |

**L'encoche survit au rechargement, au bit.** Et `⌘Z` après rechargement ne fait
**rien** — l'historique ne survit pas à une session, ce qui est le comportement
de tout le moteur et non une particularité de cette tranche. **Dit plutôt que
tu, parce qu'un utilisateur qui rouvre son document et tape ⌘Z s'attend à
annuler quelque chose.**

## 5 · AVALES — VIVANT, et c'est la vue dense qui l'a exercé

Ma scène dédiée (un trait court sous une gomme large) ne l'atteignait pas : le
trait était COUPÉ, pas avalé. C'est le cas n°2 qui l'a rendu vivant, et
largement — **6 traits avalés** à zoom 0,25, **3** à la première mesure. Le
chemin est donc exercé par un cas du banc, pas seulement écrit.

## LE BANC FINAL — 24 OK · 0 KO · 3 CP tombées

Sabotage (le build d'AVANT T7, serveur dédié) : **11 OK · 13 KO**.

`t7.patch` re-figé (**1 405 l.**), séquence `t6.patch` → `t7.patch` vérifiée sur
un worktree neuf de `146b1a3`, `tsc` vert, `npm run build` ✓ 2,37 s. Blobs
refigés.

## CE QUI RESTE, ET C'EST TOUT

- **le virage SERRÉ**, parqué comme tu l'as dit : polarité sûre (moins-manger
  seulement, 0 plus-manger), bornée par l'auto-test du contour. Réserve visible
  au dossier, pas dans cette passe.
- **Une leçon que je remonte** : ma mesure de luminance sur le surligneur
  répondait juste à la question qu'elle posait (« est-ce plus sombre ? ») et
  **ratait le défaut** (« est-ce la même FORME ? »). C'est la sœur de l'anneau
  de curseur : l'instrument décide de ce qu'on peut voir. **Une capture regardée
  vaut trois profils de luminance** quand le défaut est une forme.


---

## CORRECTION DE MON PROPRE COMPTE — il y a SIX refus, pas quatre

Une vérification de fin de passe l'a trouvée, et je la corrige plutôt que de la
laisser à la garde. J'ai écrit « trois refus nommés » puis « quatre ». Le code en
porte **six** :

| refus | exercé par un cas ? |
|---|---|
| `legacy` | **oui** |
| `épaisseur verrouillée` | **oui** |
| `translucide` | **oui** |
| `budget (N > 64)` | **oui** |
| **`trop de tronçons (N > 128)`** | **NON** |
| **`bande dégénérée`** | **NON** |

Les deux derniers sont des gardes DÉFENSIFS, et je dis ce que j'en sais :

- **`trop de tronçons`** — j'ai essayé de l'atteindre. Gomme en ZIGZAG serré
  traversant un trait épais, de 8 à **100 dents** (601 points de geste) :
  `coupes: 1` **à chaque fois**, jamais le refus. La bande est UN polygone dont
  le contour enveloppe toute la zone du zigzag, donc elle ne fabrique pas un
  tronçon par dent. Coût au pire : **12,2 ms**. **Propriété qui vaut d'être
  dite : une rature violente à la gomme ne fait pas exploser le nombre de
  morceaux** — c'est l'inverse du comportement de la lame.
- **`bande dégénérée`** — `contourDeBande` ne rend moins de 3 sommets que si le
  rayon est nul, ce qu'un geste de gomme ne produit pas (`bakeRadius` d'une
  brosse de gomme donne toujours un rayon > 0). **Je ne sais pas l'atteindre et
  je ne prétends pas qu'il soit inatteignable** : c'est une garde d'entrée, pas
  un repli de production.

C'est exactement la classe n°58, et je la remonte telle quelle : deux branches
écrites, non exercées, dont une **mesurée comme non atteinte** sur 5 géométries
et l'autre raisonnée. La garde décidera si elles doivent partir, se tester
autrement, ou rester avec leur mention.


---

## RE-FIGEAGE SUR `2a51e99` — la base a bougé sous la tranche

T4-zoom (`aca16cf`) et T6 (`2a51e99`) sont committés. `t7.patch` était figé
contre `146b1a3 + t6.patch` ; il l'est désormais contre **`2a51e99`**.

**`git apply --check` passe TEL QUEL sur `2a51e99`** — aucun conflit. Le patch
re-dérivé depuis la nouvelle base diffère de l'ancien de **10 lignes, et pas
une seule n'est du code** : cinq en-têtes `@@` (les décalages, T4-zoom ayant
ajouté ~177 lignes à `main.ts` avant mes hunks) et cinq `index` de blob. **Le
contenu de T7 est inchangé au caractère près.**

| vérification sur `2a51e99` + `t7.patch` | |
|---|---|
| `npx tsc --noEmit` | **vert** |
| `npm run build` | **✓ 2,12 s** |
| `banc:gomme-destructive` | **24 OK · 0 KO · 3 CP** |
| `banc:visee` (T6, désormais committé) | 10 OK · 0 KO · 2 CP |
| `banc:verrou-gomme` · `gomme-ordre` · `visee-calques` | 10/0 · 5/0 · 7/0 |
| `banc:t3` · `banc:cout-lasso` | 11/0 · 6/0 |
| **`banc:zoom-profond`** (la loupe de T4-zoom) | **5/0 puis 51 OK · 0 KO · 5 CP** |

Ce dernier est le seul qui comptait vraiment pour la question « les hunks se
croisent-ils ? » : T4-zoom touche `main.ts` côté loupe et HUD, T7 côté
`planifierGomme` et `endStroke`. **Les deux tranches ne se voient pas** — et
c'est mesuré plutôt que déduit des numéros de ligne.

Blobs refigés depuis l'arbre `2a51e99 + T7` (`t7-main.ts`, `t7-transverse.ts`,
`t7-banc.mjs`, `t7-package.json`). L'ancien patch est gardé sous
`t7-sur-146b1a3.patch.old` — l'A/B de la nuit reste rejouable.


---
---

# T7 v3 — LES TROIS GARDES DE LECTURE, PLIÉES

`t7v3.patch` (**1 930 l.**, chiffre RELEVÉ et non recopié), figé contre
`2a51e99`, `--check` vert sur un worktree neuf, tsc + build verts,
**reconstruction vérifiée** (les trois fichiers de l'arbre reconstruit sont
identiques au worktree, et le § 2.4 y est).

## LES BLOQUANTS

### 1 · LA SYMÉTRIE — un SEPTIÈME refus, et c'était un angle mort complet

La garde d'intégrité l'a trouvé **au flux de contrôle, sans une mesure** : sous
un guide de symétrie, l'aperçu montre le miroir s'effacer
(`majRepliquesVives` s'applique aussi à `liveEraseMesh`), et le chemin de succès
sortait **avant** la ligne qui émet les répliques. **L'encre du côté miroir
réapparaissait au relâché**, `materialisee: true`, aucun refus, aucun warn — la
moitié d'un geste destructif, perdue en silence. Le rapport n'en parlait nulle
part : ni mesures, ni non-mesurés, ni risques.

**Refus `symétrie`**, avant tout le reste. La bande d'aujourd'hui gère déjà
miroir + sœurs par calque, donc le refus rend la parité EXACTE. Planifier N
contours isométriques serait une tranche, pas une ligne.

**Trois cas, en polarité** — et il en fallait trois parce que deux ne suffisaient
pas : le refus se nomme (`bandes: 2`, la bande et sa réplique) · **l'encre miroir
s'efface pour de bon** (12 602 → 10 002 px, **−2 600**) · et symétrie ÉTEINTE,
**la découpe revient** (`coupes: 1`). Sans le deuxième, un build qui refuserait
sans rien effacer passerait. Sans le troisième, un build qui refuserait toujours
passerait aussi.

⚠️ **Deux erreurs de scène que j'ai dû corriger en route, et elles se
ressemblent** : le centre du guide est en coordonnées MONDE (posé à `{640, 400}`
littéral, l'axe tombait hors vue et la réplique naissait hors champ — la fenêtre
mesurait 0 px des deux côtés) ; et la fenêtre du miroir, posée « par symétrie
supposée », ne contenait rien. Les deux sont réparées de la même façon : **on
demande au DOCUMENT et à la CAMÉRA où les choses sont**, au lieu de les déduire.
Une prémisse garde désormais que la fenêtre contient bien de l'encre avant la
mesure.

### 2 · ⌘Z « au bit » qui n'assertait pas le bit

`d.bakes === 0 && d.bandes === 0` sous un titre qui affirmait le bit, et un
affichage qui montrait **post-gomme → post-undo**, deux documents qui DOIVENT
différer. Le cas était **vert à vie** : un undo restaurant un document faux
l'aurait passé. Il compare désormais à l'empreinte d'**avant la gomme** — qui
existait quinze lignes plus haut.

### 3 · LE COMPTE DES REFUS, FAUX DANS LE CODE LIVRÉ

Je m'étais corrigé au rapport (« six, pas quatre ») **et le diff portait encore
« trois »**, à deux endroits. La correction vivait dans un artefact que personne
ne relit. `gommeBilan` porte maintenant **la table des SEPT causes**, avec ce
que chacune dit et laquelle est exercée — et un seul endroit la tient, parce
qu'un compte écrit à deux endroits y a déjà divergé.

### 4 · LE COMMENTAIRE « PAIR-IMPAIR » — il décrivait un BUG

`pointInPoly` est un test d'**ENROULEMENT**, pas de parité. Et la règle que
j'annonçais aurait été un défaut : en pair-impair, une gomme qui **croise son
propre trajet** — un X, un gribouillis — laisserait un losange d'encre intacte à
chaque auto-croisement. L'enroulement y rend `wn = 2` → mangé.

Le commentaire porte maintenant **la démonstration complète** (fournie par la
garde géométrie) : offsets exactement à `r_i` parce que `normaleEn` normalise ·
cordes incluses dans les capsules · contraction sur la ligne centrale sans
sortir ⇒ enroulement nul dehors ⇒ **le plus-manger est impossible par
construction**, replis et auto-croisements compris. C'est LA justification de
sécurité de la tranche, et elle était écrite pour un autre algorithme.

### 5 · LE PATCH PERDAIT LA QUESTION DE GATE

`docs/dossier-de-gate-global.md` était absent du patch figé : le § 2.4 (la
question posée à Reda), la ligne T7 du § 1.4 et la réserve du § 4.4 n'existaient
que dans l'arbre. Tout arbre reconstruit par la méthode que le rapport
revendique les perdait **en silence**. `t7v3.patch` les contient — vérifié sur
l'arbre reconstruit.

### 6 · LE CAS DES BANDES ANCIENNES ÉTAIT INFALSIFIABLE

La garde des bancs l'a mesuré : la bande d'un refus « épaisseur verrouillée »
**ne mord pas le trait verrouillé lui-même**, donc la fenêtre était SATURÉE par
son encre (4 386 px sur 4 644, **94 %**) avant même le dépôt. Delta maximal
atteignable **+258 px** contre un seuil d'échec à **1 000** : l'assertion ne
pouvait pas tomber, et le « +0 px » ne distinguait pas « la bande mord » d'« les
bandes sont inertes ».

**Scène refaite, et elle sépare les rôles** : un trait VERROUILLÉ *hors du champ
de mesure* (il ne sert qu'à faire refuser la gomme), un trait NORMAL *sous la
bande* (c'est lui qu'elle mord, et c'est SON encoche qu'on mesure), un troisième
qu'on dépose. **Une prémisse garde que la fenêtre n'est pas saturée** (≥ 2 000 px
de marge). Et le commentaire « si un jour quelqu'un matérialise au chargement, ce
cas rougit » est retiré : **il était faux deux fois** — le cas ne recharge jamais,
et son assertion ne pouvait pas tomber.

## LES POINTS PRIS AU VOL

- **bbox → morsure** : les refus par trait se décidaient sur des RECTANGLES ; un
  surligneur simplement proche forçait la bande. Ils se décident maintenant
  **après le test de morsure**. Le budget, lui, reste sur les candidats — c'est
  une borne de COÛT, elle doit tomber avant le travail qu'elle borne. Cas neuf :
  surligneur en diagonale dont la boîte croise celle de la gomme par un coin,
  encre à 250 px de là → **`candidats: 2 · mordus: 1`, le geste COUPE**.
- **`trop de tronçons` est ATTEIGNABLE**, et mon sondage précédent allait dans le
  mauvais sens. Ce n'est pas une gomme en zigzag sur un trait droit (la bande est
  UN polygone, elle enveloppe la zone : `coupes: 1` jusqu'à 100 dents) — c'est
  une gomme DROITE sur un TRAIT EN PEIGNE. Mesuré : **`trop de tronçons
  (141 > 128)`** à 70 dents. Et la polarité : un peigne de 40 dents **se
  découpe** (`coupes: 1`) — le plafond est une borne, pas un veto.
  ⚠️ **L'échantillonnage du peigne compte autant que son nombre de dents** : ma
  première géométrie (4 points par dent) rendait `candidats: 1 · mordus: 0`.
- **Deux compteurs neufs au bilan, `candidats` et `mordus`** — sans eux,
  « 0 coupe » ne distingue pas « la gomme a raté sa cible » de « le garde a
  refusé ». C'est ce couple qui m'a fait trouver le défaut d'échantillonnage.
- **Trois assertions renforcées** : le budget vérifie le NOMBRE (`budget (2 > 64)`
  passait un `startsWith`) et la présence de la bande ; « tous calques » asserte
  `avales === 0` ; et `gommer()` prend enfin sa **taille en paramètre** — un
  7ᵉ argument était passé à une fonction qui en prenait six, **ignoré en
  silence**, si bien que le cas du budget croyait gommer à 200 et gommait à 40.

## LES CORRECTIONS DU RAPPORT

- « un geste avorté ne matérialise rien » — **FAUX** : seuls Échap et le second
  doigt passent par `cancelStroke` ; `pointercancel` et `blur` prennent
  `abortGestures`, qui finit par `endStroke`. **La matérialisation TOURNE sur ces
  deux sorties.** Comportement en parité (la bande s'y posait déjà), mais c'était
  une vérification qui n'avait pas eu lieu.
- « exactement 2 600 px » → **du même ORDRE que les 2 496 mesurés, pas
  identiques** (104 px, 4,2 %).
- « Dit plutôt que tu. » — phrase tronquée, complétée.
- « la gomme rejoint la doctrine de la lame » → **PAS la même portée** : la lame
  refuse PAR TRAIT (elle coupe les opaques du même geste), la gomme refuse LE
  GESTE ENTIER. Cause commune, portée différente.

## LE BANC — 33 OK · 0 KO · 3 CP tombées

Sabotage (le build d'AVANT T7, `2a51e99` nu) : **15 OK · 18 KO**.

Non-régression : `visee` 10/0 · `verrou-gomme` 10/0 · `gomme-ordre` 5/0 ·
`visee-calques` 7/0 · `t3` 11/0 · `cout-lasso` 6/0 · **`zoom-profond` 5/0 puis
51/0**.

## RÉSERVES PORTÉES DEPUIS LES VERDICTS (à verser au dossier)

1. **Sur sortie anormale, la matérialisation tourne avec la MAUVAISE PORTÉE.**
   `abortGestures` appelle `finGomme()` (qui met `eraseScope = null`) AVANT
   `endStroke()` : le plan lit alors une portée nulle et ne coupe que le calque
   actif, là où le relâché normal aurait coupé toute la portée. **Pré-existant** —
   le chemin bande perd ses sœurs de la même façon — mais T7 le transporte d'un
   masquage récupérable vers une découpe destructive. 1 ligne d'écart d'ordre,
   0 cas de banc.
2. **Contradiction de doctrine lame/gomme sur interruption.** `main.ts:14550`
   écrit « un geste dont on n'a pas vu la fin ne doit pas trancher le document »
   pour refuser la LAME interrompue ; la gomme, elle, TRANCHE sur blur et
   pointercancel. À arbitrer ou à documenter.
3. **L'oracle `dansLaBande` est APPROCHÉ à rayon variable**, et l'auto-test n'a
   ni cas à rayon variable ni cas en X (auto-croisement).
4. **Une bande de gomme ne mord PAS visuellement un trait à épaisseur
   verrouillée** (0 px retirés sur 4 386 mesurés par la garde) : « refus ⇒
   bande » signifie donc, sur ce trait-là, **« la gomme ne fait rien de
   visible »**. Ni le banc ni le dossier ne le disaient. Le verrou complet de
   Reda est ENFIN tenu par la découpe ; l'incohérence porte sur les refus.
5. **Le virage serré** reste parqué avec sa borne (polarité sûre, 0 plus-manger).
