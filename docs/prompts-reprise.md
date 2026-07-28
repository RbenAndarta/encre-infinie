# Prompt de reprise — finir le cutter, puis enchaîner les vagues

> Mis à jour **2026-07-27** après le test manuel de Reda sur le cutter.
> Après un `/clear` : dire « exécute docs/prompts-reprise.md ». CLAUDE.md + la
> mémoire projet se rechargent tout seuls ; le reste est dans les docs.
> Réglages conseillés pour cette reprise : `opus[1m]`, effort `high`, mode
> `auto`. Sous-agents `general-purpose` pour l'audit de parité (contexte
> jetable), `hot-path-guard` bloquant avant chaque commit touchant `src/`.

## ⏭️ À EXÉCUTER MAINTENANT (2026-07-27) — 4 étapes, dans cet ordre

### ÉTAPE 1 — Finir l'outil CUTTER — **LIVRÉE, EN ATTENTE DU TEST DE REDA**

> **FAIT le 2026-07-27** (branche `outil-cutter`). Les trois défauts sont
> corrigés et MESURÉS ; leçons **65 à 68** ajoutées. Ce qu'il faut savoir avant
> de le lui faire tester :
>
> 1. **Coupe NETTE** : le bout coupé est TRANCHÉ par le plan de coupe (0 encre
>    jusqu'à x=398, pleine hauteur à x=400 sur une brosse de rayon 21), et la
>    coupe reste INVISIBLE quand les morceaux ne bougent pas (0 px différent sur
>    9 600, avant ET après un aller-retour de zoom). Deux fausses pistes payées :
>    supprimer le disque de bout ne fait RIEN (leçon 65), et le second
>    constructeur d'options de tessellation défaisait le correctif à la première
>    recuisson (leçon 66). **Réservé à l'encre OPAQUE** (`BrushOptions.netCut`) :
>    sur du translucide, trancher la géométrie ouvre une couture claire mesurée
>    (1 264 px contre 155) — le translucide garde donc EXACTEMENT le rendu
>    d'avant, arrondi compris. **À faire arbitrer par Reda** (leçon 68).
> 2. **Lecture PERSISTANTE** : plus d'éclair de 600 ms. Les morceaux sont
>    SÉLECTIONNÉS (donc manipulables tout de suite, comme le couteau
>    d'Illustrator) et la ligne de coupe reste en POINTILLÉS, ancrée au monde —
>    la signalétique du lasso, pas une troisième langue. Mesuré : vivant après
>    1 300 ms RÉELLES, collé au dessin au pixel après un pan de 70 px, effacé par
>    Échap / changement d'outil / geste suivant (dès le POSÉ). ⚠️ La TEINTE de
>    sélection, elle, est quasi invisible sur de l'encre opaque (0,45 → 251/255) —
>    défaut PRÉ-EXISTANT du lasso comme de la lame (leçon 67), à arbitrer.
> 3. **Portée = calque ACTIF seul** : prouvé (lame à travers deux calques → seul
>    l'actif est tranché) et l'échec NOMME la portée (« N traits traversés sont
>    sur un autre calque »), le test de croisement des autres calques n'étant payé
>    que sur le chemin d'échec.
>
> **Correctif du 2026-07-28 après son test** (commit 18d4e55, leçon n°69) : il a vu
> un LISERÉ clair à la coupure — mon banc coupait des traits DROITS, le défaut
> n'existe que si la brosse est plus ÉPAISSE que le rayon de courbure du tracé.
> Cause : je PROJETAIS les sommets sur le plan, ce qui rentre le bord extérieur du
> ruban. Ils GLISSENT désormais le long du cercle jusqu'à l'intersection
> cercle ∩ plan, et les QUADS ne sont plus touchés du tout (un quad ne déborde
> jamais à cause de la coupe — seulement par courbure, et cette encre lui
> appartient). Mesuré : 8 px d'encre perdus → 4 px sur le cas extrême
> (r/R = 0,89), trait droit inchangé, surligneur à la parité exacte.
>
> Vérifié aussi : `?legacy=1` identique ; 100 000 traits → relâché 11,4 ms et
> première frame 47 ms, tous DEUX meilleurs qu'avant le diff (16,7 et 57,9 ms,
> A/B avec le diff remisé) ; coût par frame tant que la sélection est affichée
> 2,66 ms contre 1,28 (43 morceaux) — dans le budget, à surveiller.

Trois défauts constatés par Reda à son test manuel. **Périmètre : ces trois
points, rien d'autre.** Ne refonds ni le lasso ni la sélection.

1. **La coupe laisse un ARRONDI** à l'endroit tranché ; il veut une coupure
   NETTE, droite. `splitStroke` passe pourtant déjà `capStart`/`capEnd` aux
   morceaux exactement pour ça — trouver pourquoi l'embout reste rond et
   corriger. Le tracé doit respecter le trait fait à la Wacom, à la pointe.
2. **Ce qui vient d'être coupé n'est visible que 600 ms** (`cutFlash`). Il le
   veut PERSISTANT : on voit ce qu'on a coupé jusqu'à ce qu'on change d'outil
   ou qu'on fasse un autre geste. Reprendre la signalétique de la SÉLECTION
   plutôt que d'inventer une troisième langue visuelle.
3. **La PORTÉE revient au CALQUE ACTIF SEUL.** Reda annule sa décision du matin
   (« tout ce qui est visible ») : on ne tranche que le calque sur lequel on
   travaille, comme le dessin et la gomme. Le message d'échec doit le dire.

`docs/protocole-modif.md` obligatoire (auto-checklist §2, `hot-path-guard`
BLOQUANT avant commit, banc au pixel sur `?seed=1` ET `?legacy=1`). Puis skill
`gate-etape`.

### ÉTAPE 2 — Consigner la dette (après le feu vert de Reda sur l'étape 1)

Le trio **CUTTER + LASSO + SÉLECTION est à retravailler ENSEMBLE**, et c'est
déjà le périmètre de la **vague 6**. L'écrire dans `docs/plan-vagues.md` (§
vague 6) et dans la mémoire projet : comportement du cutter à revoir « comme le
lasso », coupe qui respecte le tracé à la pointe, lecture visuelle persistante —
et la sélection partielle vectorielle (3F.1, leçon n°56) qui y revient aussi.
Merge de `outil-cutter` sur `main` après son feu vert.

### ÉTAPE 3 — Audit de parité AVANT de reprendre les vagues

Déléguer à des sous-agents (contexte jetable, en parallèle) la vérification des
features attendues pour un outil COMPLET, en croisant **trois** références :
handbook Procreate (`docs/procreate-handbook/` + `docs/comparatif-procreate.md`),
Endless Paper (`analyse-endlesspaper-app.md`, `docs/native/`), et **Adobe
Illustrator** pour tout ce qui est vectoriel (couteau/ciseaux, sélection
directe, tracés ouverts/fermés). Livrable : un tableau « attendu / présent /
manquant / vague cible » qui MET À JOUR `docs/comparatif-procreate.md` — pas un
document de plus.

### ÉTAPE 4 — Enchaîner les vagues, tranche par tranche

Ordre validé : **vague 4** (sensation & entrée pro) → **vague 5** (couleurs
avancées) → **vague 6** (sélections & transform pro, où le cutter se refait).
Découper chaque vague en tranches COURTES et visibles. Une tranche = un diff
mono-sujet + garde adverse + banc + test manuel de Reda + son « c'est bon »
avant la suivante.

⚠️ **Une boucle qui enchaîne les vagues ne peut PAS être autonome de bout en
bout** : la règle d'or ci-dessous fait de son test la fin de chaque tranche. La
boucle enchaîne les tranches ; elle s'arrête à chacune.

## RÈGLE D'OR (non négociable)

La boucle S'ARRÊTE à chaque tranche VISIBLE pour le **test manuel de Reda** +
son « c'est bon » (skill `gate-etape`). Rien n'est mergé sur `main` sans son feu
vert ressenti. Une tranche de PLOMBERIE invisible (ex. Temps 1) se prouve au
banc (bit-identique) — pas de ressenti à gater, mais garde + banc obligatoires.

## Modèle & délégation (économie de tokens Fable — décision Reda 2026-07-24)

Constat : **la boucle de session repaie son contexte à CHAQUE tour** (CLAUDE.md
+ mémoire + historique qui grossit). Donc le modèle de la BOUCLE est ce qui
coûte le plus. Les sous-agents, eux, ont un contexte frais et jetable. D'où deux
modes ; les alias `opus`/`fable` résolvent toujours vers le dernier modèle de
leur famille (rien à changer quand une version sort).

### MODE A — Opus en boucle, Fable consultant (RECOMMANDÉ, éco Fable maximale)

Le vrai zéro-Fable. La session tourne sur **Opus** ; il code en direct (il EST
déjà Opus, inutile de déléguer le code). Fable n'est **convoqué qu'à la demande**
sur une vraie décision d'archi — facturé seulement sur le brief, pas sur tout
l'historique.

- **Opus (boucle)** : cadre la sous-tranche avec Reda, code en appliquant
  `docs/protocole-modif.md` (auto-checklist §2, zones minées, typecheck),
  décrit/fait jouer le banc, gate avec Reda, committe (français, `moteur-ordre`).
- **`fable-arbitre` (sous-agent Fable)** : convoqué UNIQUEMENT sur un arbitrage
  d'architecture (choix d'algo/structure/séquencement). Reçoit une question
  CADRÉE + options + contexte, rend UN verdict. Ne code pas, ne gate pas.
- **`hot-path-guard` (sous-agent Opus)** : relecture adverse BLOQUANTE du diff
  non committé (séparation auteur ≠ relecteur préservée même si Opus code ET
  committe). Verdict « RAS » exigé.
- **Reda** : juge de paix — test manuel, « c'est bon ».
- *Option* : pour garder la boucle Opus légère sur une longue session, elle peut
  déléguer un gros diff à `implementeur-canvas` (Opus) — mais ce n'est pas requis.

⚠️ Compromis assumé : un Fable convoqué raisonne depuis le brief, PAS depuis la
session vécue (ce « vécu » est précisément le contexte qu'on refuse de payer).
Idéal pour l'arbitrage cadré ; ne pas lui demander de « se souvenir » du fil.

### MODE B — Fable en boucle, Opus code (alternative)

Fable orchestre et délègue TOUT le code à `implementeur-canvas` (Opus), fait
relire par `hot-path-guard`, gate avec Reda, committe. Fable paie son contexte à
chaque tour → à choisir seulement si Reda veut Fable « aux commandes » en continu.
Répartition détaillée : `docs/protocole-modif.md` §6.

## Schéma git (isolation + rollback à tout moment)

- `main` = dernier état VALIDÉ par Reda = **3E propre** (sélection = trait
  ENTIER, validée). Ni découpe partielle, ni gomme 4.1 dessus.
- `moteur-ordre` = branche de travail COURANTE (depuis main), **13 commits
  d'avance**, TESTÉE OK par Reda le 2026-07-25 : 3E + **gomme 4.1** (vraie
  brosse) + **moteur-ordre Temps 1** (order ≠ id, bit-identique) + **Temps 2
  complet** (les 5 sous-tranches, découpe au lasso incluse). Merge sur `main`
  à proposer à Reda — c'est la première tâche de la reprise.
- `tranche-3f` (tag `tranche-3f-ok`) = code de la découpe partielle 3F.1
  REVERTÉE (référence pour le redo).
- Merge sur `main` SEULEMENT après feu vert Reda sur le résultat VISIBLE.

## ✅ RÉSOLU (2026-07-27) — « le cutter ne marche pas » : il coupait

Diagnostic clos en pilotant le navigateur de Reda (`?seed=1`, son document non
touché). **La lame tranchait, chez lui aussi** : 1 trait → coup de lame → 2
traits dans le document, **image identique au pixel** (1 580 px d'encre avant,
1 580 après), puis un clic de gomme sur une seule moitié n'efface QUE cette
moitié. La cause n'était dans aucune des cinq hypothèses ci-dessous : **une
coupe réussie est invisible par construction, et le code ne parlait qu'en cas
d'échec** — succès et échec produisaient donc la même chose à l'écran, rien.
Leçon n°64. La question qui a débloqué n'est pas « où est le bug » mais
« comment sais-tu que ça n'a pas marché ? ».

**LIVRÉ le 2026-07-27** (5 commits sur `outil-cutter`, 20 défauts trouvés dont 7
bloquants, deux passes de garde adverse) : éclair de 600 ms en couleurs
ALTERNÉES sur les morceaux ; message explicite quand rien n'est tranché ; **CLIC
= ce trait sélectionné** (contour + boîte de transformation 3E, empilement par
calque puis `order` puis `id`), y compris pour re-désigner l'autre morceau ;
`cutActive` réparé dans les 4 sites de geste (propriété multi-touch ×2,
`camera.update`, `thumbsAllow`) ; raccourci `k` → `x` (`k` était le verrou
d'épaisseur).

**VERDICT DE REDA À SON TEST** : le déplacement / la rotation / la suppression
d'un morceau **fonctionnent** (« clique une moitié → elle seule se teinte avec sa
boîte ; clique l'autre → c'est elle »). Restent les 3 défauts de l'ÉTAPE 1
ci-dessus — dont un REVIREMENT à respecter : **la portée redevient le CALQUE
ACTIF SEUL**, la décision « tout ce qui est visible » du matin est annulée.

**BACKLOG du cutter** (relevé par la garde adverse, non bloquant) : (a)
`cutBakedByLine` n'a ni seuil de longueur ni fusion, contrairement à
`clipBakedByPoly` — une main qui oscille 7 fois en travers de la ligne crée 8
morceaux dont 6 miettes de 0,05 unité, chacune un StrokeRec persisté (aucune
perte de matière ni NaN : vérifié sur 14 cas) ; (b) le coût du relâché n'est
pas borné par la longueur du tracé (`cutPts` sans décimation, et la bbox de
rejet grandit avec la ligne).

<details><summary>Plan de diagnostic d'origine (conservé pour la méthode — il
n'a rien trouvé, et c'est ça l'enseignement)</summary>

**Vérifier dans cet ordre, en le lui demandant :**

1. **La branche servie.** Le cutter n'existe QUE sur `outil-cutter`. Le serveur
   Vite sert la branche COURANTE : sur `main`, le bouton n'existe pas et « ça
   ne marche pas » est littéralement vrai. → `git branch --show-current`, et
   si besoin `git checkout outil-cutter`.
2. **Le rechargement.** Vite recharge à chaud, mais un module peut rester
   périmé. → rechargement FORCÉ (⇧⌘R) avant tout jugement.
3. **LA QUESTION DISCRIMINANTE, jamais posée** : quand il trace avec le
   cutter, **voit-il la ligne ROUGE POINTILLÉE ?**
   - **NON** → le geste n'atteint pas la branche `cut` : suspecter le
     `pointerdown` (outil non sélectionné, `nav.capturesPointer`, calque actif
     masqué qui sort par `toast('Calque masqué…')`), ou le bouton `btn-cutter`
     absent (cf. point 1).
   - **OUI mais rien n'est coupé** → c'est la PORTÉE ou la géométrie :
     le trait visé est-il sur le calque ACTIF (surligné en bleu) ? Le bandeau
     « Ce trait est sur un autre calque » s'affiche-t-il ? Si aucun bandeau
     n'apparaît non plus, la ligne n'a pas croisé la ligne CENTRALE du trait
     (elle a frôlé) — cas silencieux assumé, à revoir.
4. **Le mode.** Son canvas réel (sans `?seed=`) a la persistance et plusieurs
   calques ; le banc tourne à `?seed=1` sur un ou deux calques. Lui faire
   essayer `http://localhost:5173/?seed=1` : si ça coupe là et pas sur son
   canvas, c'est l'état de SON document (calques, verrous, masquages).

**Hypothèse la plus probable, à confirmer et non à supposer** : la PORTÉE au
calque actif. Reda a dit lui-même « les calques de mon côté étaient masqués ».
Si c'est confirmé, la vraie correction n'est pas le bandeau mais **d'élargir
le cutter à tous les calques VISIBLES** — un geste qui promet « je trace, ça
coupe » ne peut pas ignorer ce que l'utilisateur voit. Décision à prendre AVEC
lui (c'est la question 1 ci-dessous).

</details>

## ÉTAT ACTUEL (2026-07-27) — découpe différée MERGÉE ; outil CUTTER à gater

- **`main` = découpe différée assainie + frontière de sélection en pointillés**,
  mergée après le test manuel de Reda du 2026-07-27 (merge `ce34c22`). Son test
  a validé les 4 points, produit 1 correctif (la frontière) et 1 demande
  d'outil (le cutter). Trois passes de garde adverse avaient trouvé 12 défauts
  réels avant lui, tous dans le multi-pointeur et l'historique.
- **`outil-cutter` = branche de travail COURANTE**, 2 commits (`319da8e`,
  `f848d70`). NON GATÉ.
  - On trace une ligne (rouge pointillé, bouton lame ou touche **X** — `K`
    était DÉJÀ le verrou d'épaisseur, collision relevée par la garde), et au
    relâché tout trait **VISIBLE** (`alphaOf > 0`, tous calques) est tranché.
    Coupe
    immédiate, un seul pas d'undo (op `split`).
  - La seule vraie difficulté tenait en une ligne : `segLineCrossings` part de
    `i = 1` là où `segPolyCrossings` referme la boucle. Réutiliser le calcul du
    lasso aurait tranché les traits le long d'un segment invisible reliant
    l'arrivée au départ du geste.
  - MESURÉ : coupe INVISIBLE (0 px différent sur 3 colonnes dont celle de la
    coupure) ; un clic ne coupe rien ; une ligne dans le vide ne coupe rien ;
    un seul ⌘Z rend le trait entier ; 100 000 traits → 39 morceaux, relâché
    8,8 ms (une frame de hoquet au lâcher, À SURVEILLER).
  - **« Ça ne marche pas » = RÉSOLU** (voir en tête de ce document) : la lame
    coupait ; c'est le SILENCE qui était le défaut. Livré le 2026-07-27 :
    portée = tout ce qui est visible, ÉCLAIR de 600 ms sur les morceaux en
    couleurs alternées, message quand rien n'est tranché. Mesuré : coupe
    toujours invisible (1 580 px d'encre avant / après), éclair 380 px rouges +
    376 bleus sans résidu, éclair collé au trait au pixel quand la caméra bouge
    (colonne 59,5 → 129,5 après un pan de 70 px), relâché **4,6 ms sur 8 000
    traits**, identique en `?legacy=1`.
  - **La passe de garde adverse a ENFIN rendu son verdict** (2 relances) :
    10 violations, 4 bloquantes, **toutes ANTÉRIEURES au diff du jour** —
    `cutActive` absent des deux filtres de propriété multi-touch (un second
    doigt nourrissait la ligne et pouvait DÉCLENCHER la coupe sur un tracé à
    moitié fait) et d'`isDrawing` (molette pendant la coupe → coupe le long
    d'un chemin jamais tracé) ; `strokeCrossesLine` coûtait **214 à 675 ms** au
    relâché sur un document multi-calques (aucun rejet par bbox, un `.sort()`
    par segment) — supprimé avec la portée élargie ; `k` collidait avec le
    verrou d'épaisseur. Les 4 sont corrigées et re-mesurées.
  - **RESTE À TRANCHER** : le SURLIGNEUR — découper un translucide reste
    visible (défaut pré-existant, leçon n°62), vrai pour le lasso comme pour le
    cutter.

## ÉTAT PRÉCÉDENT (2026-07-26, 3e mise à jour) — découpe différée ASSAINIE

**Première chose à faire : demander à Reda son test manuel sur
`selection-diverse` (liste ci-dessous). Rien ne part sur `main` sans son
« c'est bon ».**

- `main` = Temps 2 + règle non nulle, **validés par Reda**. Inchangée.
- `selection-diverse` = branche de travail, 3 commits d'avance :
  - `7471851` docs ; `b05cb8d` **leçon n°63** ; `5a55ce6` **les 6 défauts de
    la garde adverse sur la découpe différée, + 1 trouvée sur mon correctif,
    + 2 manques pré-existants de la même famille**.
  - Reda a dit « c'est testé et c'est ok » sur la découpe différée elle-même
    (2026-07-26) — mais AVANT que la garde ne trouve ces 6 défauts, qui
    vivent tous dans le multi-pointeur et l'historique, hors de portée d'un
    test à une seule main. Le feu vert est donc à REPRENDRE.
- `profondeur-mesh` (commit `02a6bb1`) = tranche « profondeur du chemin mesh »
  **PARQUÉE, NON MERGEABLE**. Elle éteint 4 défauts d'affichage (trou de gomme
  rebouché pendant l'aperçu, deux teintes de sélection, portion non
  sélectionnée éclaircie, trait ancien qui repasse devant) — tous mesurés en
  A/B — mais la garde y a trouvé **5 violations**, dont deux de fond : le
  chemin mesh et le champ de chunks **ne partagent pas un espace
  d'empilement** (le conteneur de meshes est rendu après TOUT le champ,
  structurellement), si bien qu'un trait passant sous un translucide plus
  récent est REJETÉ au lieu d'être glacé, et que le retrait de l'AlphaFilter
  n'est pas compensé là où le composite n'est pas forcé. **Le vrai correctif
  est structurel : UN SEUL espace d'empilement trié par calque.** Détail
  complet dans le message de commit.

### CE QUI RESTE À FAIRE TESTER PAR REDA (branche `selection-diverse`)
1. lasso qui traverse des traits → rien ne bouge dans le document, l'aperçu
   montre la portion prise atténuée ;
2. clic dans la sélection sans bouger → rien ne mute ; glisser → c'est là que
   la découpe se matérialise ;
3. **attraper une poignée de transformation et la relâcher sans rien régler
   → il ne doit RIEN se passer, et rien ne doit bouger à l'écran pendant le
   micro-mouvement** ; puis un vrai réglage → il passe normalement ;
4. Échap et UN ⌘Z → le trait entier revient ;
5. **écran tactile** : glisser la sélection d'un doigt et taper « Annuler »
   (ou un bouton de la barre de sélection) de l'autre → le geste survit, le
   bouton est ignoré. C'est le défaut le plus sérieux trouvé par la garde.

### DÉFAUTS PRÉ-EXISTANTS mesurés, A/B-prouvés ANTÉRIEURS, à arbitrer
- **un REDO de gomme ne rend pas son trou** (l'historique restaure le trait,
  l'écran non) ;
- **zoomer sur une sélection lui fait perdre sa teinte** (la recuisson LOD
  réécrit la couleur d'origine sans savoir que le trait est sélectionné) ;
- les deux de la 2e mise à jour ci-dessous (surligneur découpé visible, fuite
  du garde anti-redécoupe) restent valables.

## ÉTAT PRÉCÉDENT (2026-07-26, 2e mise à jour) — découpe DIFFÉRÉE codée, NON GATÉE

**Première chose à faire : lire ce bloc, puis proposer à Reda la tranche
« PROFONDEUR DU CHEMIN MESH » (ci-dessous). Ne PAS recommencer la découpe
différée : elle est codée, mesurée et committée.**

- `main` = Temps 2 + règle non nulle, **les deux validés par Reda**.
- `selection-diverse` = branche de travail, commit **14892dc** =
  **découpe DIFFÉRÉE** (le point 7 de docs/moteur-ordre.md). Un geste de
  sélection ne mute plus le document ; la découpe n'a lieu qu'au premier
  geste qui l'exige. **NON TESTÉE PAR REDA, NON MERGEABLE.**
- Reste dû sur cette tranche : **3e passe de `hot-path-guard`** (les deux
  premières ont trouvé 2 bloquants + 2 régressions de mes propres
  correctifs, tous corrigés), puis le **test manuel de Reda**.

### Ce qui est MESURÉ (banc seulement, jamais la main de Reda)
Lasso ne crée rien (rejeu ×3 stable à 100 000) ; Échap et UN ⌘Z rendent le
trait entier, **0 colonne différente sur 640** ; un CLIC pur et un
déplacement de 3 px ne découpent rien ; poser 0,3 ms / 1re frame de
mouvement 4,9 ms / suivantes 0,1 ms (budget 8,33) ; ⌘Z ignoré pendant un
geste et l'op précédente survit ; legacy + vue dense OK.

### PROCHAINE TRANCHE — « profondeur du chemin mesh » (demandée par Reda)
Deux défauts restants ont **la même cause racine** : le chemin MESH
(aperçu de sélection, drag, traits verrouillés, legacy) n'écrit pas la
profondeur et porte sa propre convention de teinte (0,55 contre 0,45 en
chunk). D'où :
- **(a)** le trou d'une gomme se **rebouche pendant l'aperçu** — mesuré
  732 → 253 → 732, donc transitoire, rien de permanent ;
- **(b)** deux nuances de teinte de sélection cohabitent à l'écran.
Une seule tranche corrige les deux **et** répare le même défaut sur le
déplacement de sélection normal (ancien, jamais traité). Zone MINÉE
(`layers.ts`/compose, leçons 27/38/39/52) : shader avec z par sommet issu
de `Chunk.depthFor(order)`, état depth dans Pixi, et cible de rendu avec
depth garantie dans CHAQUE mode (direct, composite, legacy, farMode).
⚠️ Un essai de correction de la teinte seule a été écrit, **mesuré non
concluant et RETIRÉ** — les chiffres sont dans le code (`buildPreviewHost`)
pour que personne ne le retente en croyant avoir trouvé.

### Test sur tablette (question de Reda, 2026-07-26)
**Aucun environnement spécifique à créer.** C'est une app web Vite :
`npm run dev -- --host` expose une adresse `http://192.168.x.x:5173` à
ouvrir depuis la tablette sur le même Wi-Fi. Même code, même build. Sur
Mac, 5 des 7 tests de la tranche sont déjà faisables (souris/Wacom) ; seuls
le tap 2 doigts et les deux doigts simultanés exigent un écran tactile.

### Plafond à faire juger
64 traits découpés par lasso au maximum ; au-delà ils sont pris ENTIERS,
avec un message à l'écran (jamais de troncature silencieuse). K choisi sur
mesure CPU ; le coût **par frame** des 64 conteneurs n'a pas pu être mesuré
sans navigateur — à confirmer ou abaisser au test.

## ÉTAT PRÉCÉDENT (2026-07-26) — Temps 2 MERGÉ, chantier SÉLECTION ouvert

- **`moteur-ordre` est MERGÉ sur `main`** (merge `--no-ff` b200a14, 14 commits :
  gomme 4.1 + Temps 1 + les 5 sous-tranches du Temps 2). Feu vert de Reda du
  2026-07-25. Dépôt LOCAL, aucun remote : rien à pousser.
- Branche de travail COURANTE : **`selection-diverse`** (depuis `main`).
- Les 3 questions de produit du Temps 2 sont TRANCHÉES par Reda :
  **(a)** la sélection ne doit plus muter le document → **découpe DIFFÉRÉE**
  (prochain chantier) ; **(b)** lasso auto-intersectant → **règle NON NULLE,
  FAITE et VALIDÉE** (« c'est bon », 2026-07-26, d439352 + dbe5c57) ;
  **(c)** `?legacy=1` gommes entières → **backlog assumé**.
- Suite du cap après (a) : **sélection diverse** (lasso booléen Add/Remove/
  Invert, Clipper2 candidat), puis **Vague 4 brosses** (4.2 → 4.7).

### Deux défauts PRÉ-EXISTANTS mesurés en gatant (leçon n°62) — pas des régressions

Tous deux A/B-prouvés antérieurs (en repassant `main.ts` en pair-impair, les
chiffres sont rigoureusement identiques) :
1. **Découper un SURLIGNEUR est VISIBLE** : 983 px différents à ×6, 1 342 à
   ×40 ; la primitive seule ajoute une couture sombre (874 px dont 858 plus
   sombres). La preuve « découpe INVISIBLE, 0 colonne sur 445 » avait été
   faite sur une brosse OPAQUE et généralisée à tort.
2. **Le garde anti-redécoupe FUIT sur document dense** : à 100 000 traits,
   caméra épinglée, rejouer le même lasso créait 62 puis 36 morceaux
   (16/14/12 avec la nouvelle règle). Défaut de PRÉCISION AU BORD ; la
   découpe différée le ferme structurellement.

### Rappels de banc re-payés le 2026-07-25 (rien de neuf, mais ça a coûté)

- **Leçon n°46** : `innerHeight` est passé de 740 à 684 ENTRE deux évaluations
  (bandeau d'automatisation Chrome), décalant de 28 px toutes les sondes
  mémorisées en px écran → **tenir un banc dans UNE SEULE évaluation**.
- **Leçon n°57** : sans épingler la caméra, deux passes du « même » lasso ne
  portent pas sur la même géométrie.
- **Leçon n°61** : mesurer à plusieurs paliers de zoom ET avec plusieurs
  brosses (opaque ET translucide) — chaque axe peut invalider seul une preuve.

## ÉTAT PRÉCÉDENT (2026-07-25) — TEMPS 2 COMPLET, testé OK par Reda

- **Les 5 sous-tranches du Temps 2 sont FAITES et committées** sur
  `moteur-ordre` (512b072 → 44cc035). Reda a testé et dit « pour moi c'est ok
  côté test » le 2026-07-25. La branche est donc VALIDÉE ; reste à décider du
  merge sur `main` (voir « Première chose à faire » ci-dessous).
- Les deux bugs qui avaient fait REVERTER la 3F.1 (leçon n°56) sont morts et
  prouvés au pixel : la déformation en pâtés (rayon baké, point 3) et le
  dé-gommage (`order` hérité, point 4, avec contre-preuve). La découpe au
  lasso est mesurée INVISIBLE (0 colonne différente sur 445).
- **5 leçons nouvelles, 57 à 61**, toutes attrapées AVANT commit par la garde
  ou par le banc. La plus structurante : **n°61 — une sonde à un seul niveau
  de zoom ne prouve rien sur un moteur à LOD** (j'ai réfuté à tort une
  prédiction juste de la garde en mesurant à zoom 1).
- Correctifs de bord livrés au passage : le **verrou d'épaisseur** ne
  verrouillait rien (±205 % de dérive, leçon n°60) — corrigé, c'est un
  changement d'apparence ; `persist.init()` triait par `id` (3e site couplé).
- **3 questions de PRODUIT en attente de Reda** (aucune n'est un bug), détail
  en fin du §5 de `docs/moteur-ordre.md` : (a) un geste de SÉLECTION mute
  désormais le document et pousse un pas d'undo que rien à l'écran ne signale
  — Procreate ne fait pas ça ; (b) un lasso AUTO-INTERSECTANT (fréquent à main
  levée) découpe là où on ne l'a pas voulu (`pointInPoly` est pair-impair, le
  remède est une règle non-nulle) ; (c) `?legacy=1` laisse les gommes entières
  pendant que l'encre est découpée.
- **Bug PRÉ-EXISTANT documenté, non corrigé** (accord Reda : après le
  chantier) : à la **fusion vers le bas**, la gomme du calque du haut mord
  l'encre du calque du bas. Reproduit au banc, et reproduit AUSSI sans le
  diff — protocole dans `docs/moteur-ordre.md` §4.

### Première chose à faire à la reprise

1. Demander à Reda s'il veut **merger `moteur-ordre` sur `main`** (13 commits :
   gomme 4.1 + Temps 1 + les 5 du Temps 2). Son feu vert de test porte sur
   l'état de la branche.
2. Puis trancher les 3 questions de produit ci-dessus.
3. Puis la suite du cap : **sélection diverse** (lasso booléen Add/Remove/
   Invert — Clipper2 reste le candidat) ou **Vague 4 brosses** (4.2 Pressure
   Graph → 4.7). Ordre validé par Reda le 2026-07-22.

## ÉTAT PRÉCÉDENT (2026-07-22, archive)

- **3F.1 (découpe partielle) REVERTÉE** de main : Reda a vu sur son canvas 2 bugs
  de fond (leçon n°56) — (a) découper un tracé à pression SIMULÉE le DÉFORME en
  pâtés (re-simulation par morceau), (b) dé-gommage + réordre (ids neufs,
  id=zIndex=profondeur). Décision Reda : refaire la découpe PROPREMENT, via une
  fondation moteur, AVEC la refonte gomme.
- **Cap acté (Reda « je suis ta reco »)** : gomme 4.1 → **chantier moteur-ordre**
  (découpler l'ordre de l'id) → **découpe partielle refaite** dessus → sélection
  diverse (booléens…). Puis reprendre la Vague 4 brosses (4.2 Pressure Graph…).
- **Fait** : gomme 4.1 (branche) ; moteur-ordre **Temps 1** (plomberie
  bit-identique, commit de368f0, garde RAS, banc opaque/translucide/gomme/dense
  OK). **PROCHAIN = Temps 2** (le VISIBLE).
- **2026-07-24 — analyse native EP 2.0.7** (Codex, dossier séparé hors dépôt
  `endless paper ` AVEC espace final ; rien déchiffré, cf. son §10). Elle
  **confirme empiriquement la conception du Temps 2** : leur diagnostic expose
  `Compress ZIndexes` + `Fix Broken ZIndexes` ⇒ ordre creux, découplé de
  l'identité, recompaction différée. Détail dans docs/moteur-ordre.md
  §« Confirmation empirique ». **Clipper2** (open source, dans leurs deps) =
  candidat pour le clip de polyligne du point 5 et la sélection booléenne.

## PROMPT DE REPRISE (à coller après le `/clear`)

```
Projet Encre Infinie (canvas infini de dessin, PixiJS v8). Reprise après clear.

Recharge le contexte : lis docs/prompts-reprise.md EN ENTIER (surtout « ÉTAT
ACTUEL » et « Première chose à faire à la reprise »), CLAUDE.md,
docs/lecons-erreurs.md (leçons 56 à 61), docs/moteur-ordre.md (le chantier est
TERMINÉ — lis-le pour comprendre l'existant, pas pour le refaire),
docs/passation-opus.md. Mémoire projet déjà chargée.

⚠️ Le chantier moteur-ordre est FINI et je l'ai testé. Ne le recommence pas.
Commence par me demander si on merge `moteur-ordre` sur `main`.

Modèle : détecte ton mode (cf. « Modèle & délégation »).
- Si tu tournes sur OPUS (MODE A, recommandé) : tu CODES en direct en appliquant
  docs/protocole-modif.md ; convoque le sous-agent `fable-arbitre` UNIQUEMENT sur
  une vraie décision d'archi ; fais relire chaque diff par `hot-path-guard`
  (Opus) AVANT commit ; committe toi-même après mon feu vert.
- Si tu tournes sur FABLE (MODE B) : tu ORCHESTRES, tu ne codes pas — délègue
  chaque diff à `implementeur-canvas` (Opus), fais relire par `hot-path-guard`,
  committe après mon feu vert.

Branche de travail : `moteur-ordre` (vérifie : git branch --show-current ; sinon
git checkout moteur-ordre). État : Temps 1 FAIT (order ≠ id, bit-identique). Ne
PAS re-router l'ordre — c'est fait et prouvé.

⚠️ Le chantier MOTEUR-ORDRE est TERMINÉ et testé OK par moi (2026-07-25). Ne
le recommence pas. Lis « ÉTAT ACTUEL » plus haut : ta première tâche est de me
demander si on merge `moteur-ordre` sur `main`, puis de trancher les 3
questions de produit laissées ouvertes. Historique des 5 sous-tranches, pour
mémoire :
  1) FAIT (2026-07-25) — tri-ordre / lookup-id séparés aux 2 sites couplés :
     nouveau `src/order.ts` (contrat point-fixe d'`order`, tri par comparateur
     pour la recuisson, tri par base pour les tuiles, repli compté). Preuve de
     non-régression DANS le code : `__encre.orderSort()`. Banc + garde OK ;
  2) FAIT (2026-07-25) — `order` persisté (v:3, champ optionnel, défaut = id
     ENREGISTRÉ), compteur de document `nextOrder` (les ids se compactent au
     chargement, PAS les ordres → un trait neuf doit se poser DESSUS, pas au
     milieu), tri de `persist.init()` par `order` (3e site couplé) ;
  3) FAIT (2026-07-25) — RAYON baké par point (`bakeRadius` + drapeau
     `bakedRadius` : le chemin baké ne rappelle plus perfect-freehand du tout).
     Le plan disait « pression » : insuffisant, écrit puis rejeté — la largeur
     dépend AUSSI des fuseaux d'extrémité et du streamline (leçon n°59) ;
  4) FAIT (2026-07-25) — morceaux à `order` hérité (`allocateSplitOrders` :
     le 1er garde l'ordre du parent, les suivants sur la moitié de l'espace
     libre) + primitive `splitStroke` + op d'historique `split`. Dé-gommage
     réglé, prouvé au pixel avec contre-preuve. Défaut restant, pour le 5) :
     COUTURE plus claire aux jonctions d'un SURLIGNEUR (embout plat → le
     disque du point de coupure disparaît) ;
  5) FAIT (2026-07-25) — découpe au lasso : clip de la polyligne BAKÉE, ordre
     PARTAGÉ par les morceaux (leçon n°61), embouts de coupure, garde
     anti-redécoupe, relâché ramené de 3,5 s à 10,4 ms sur 100 000 traits.
     Découpe prouvée INVISIBLE (0 colonne différente sur 445).
     TEMPS 2 COMPLET → **en attente du test manuel de Reda** (gate-etape),
     rien n'est mergé sur `main`. Trois points à lui faire juger, listés en
     fin du §5 de docs/moteur-ordre.md. Clipper2 reste le candidat pour la
     sélection booléenne (Add/Remove/Invert), pas nécessaire à cette tranche.

Méthode obligatoire (inchangée) : banc ?seed=1 (jamais mon canvas), ?seed=100000
non-régression bit-identique tant que rien n'est découpé, protocole docs/
protocole-modif.md avant tout diff src/, agent hot-path-guard BLOQUANT avant
commit (le chunkfield = leçons 40-42, zone minée), messages FR, commits sur
`moteur-ordre`. Temps 2 est VISIBLE → RIEN mergé sur main sans mon test manuel
+ « c'est bon » (gate-etape). Mon canvas réel : snapshot IndexedDB dans le
scratchpad si test d'écriture (leçon 37).
```

## Après le chantier moteur-ordre

Sélection « diverse » (multi-morceaux, lasso booléen Add/Remove/Invert) sur la
fondation ordre, puis **reprendre la Vague 4 brosses** (4.2 Pressure Graph +
Dynamics → 4.3 stabilisation → 4.4 opacité/flow par point → 4.5 Brush Studio →
4.6 bibliothèque → 4.7 tilt/azimut). Ordre validé par Reda 2026-07-22. Deux
deep-research faites (Apple Pencil ; sélection partielle+gomme) — résumées dans
la conversation, à re-sauver en docs/ si besoin pour la Vague 4.
