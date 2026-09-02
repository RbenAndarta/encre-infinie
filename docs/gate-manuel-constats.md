# Gate manuel — dépouillement des constats de Reda

Registre vivant du **gate manuel global** (vagues 4 → 10). Une ligne par constat
rapporté par Reda pendant son parcours, avec son état. Il se tient à jour à
chaque passe : c'est lui qui survit au `/clear`, pas la session.

Support de test : `docs/parcours-gate.md` (138 entrées, 12 étapes).
Branche : `vague10-theme`. **`main` reste intact.**

---

## Source — dossier PDF du 2026-08-02 (12 pages, captures annotées)

Reda a testé **les étapes 1, 3, 4, 5, 6, 7 (partiel), 8, 9 et 12**. Non
couvertes : **2** (naviguer), **10** (ajustements), **11** (exports), et dans
la 7 : rotation du canevas, Ruler Snap.

### Ce qu'il valide

| Sujet | Son verdict |
|---|---|
| Le trait nu (étape 1) | « **pas mal pour l'instant** » — feu vert PROVISOIRE, pas un « c'est bon » |
| Gomme pixel et trait, sur plusieurs calques | « fonctionne » |
| Guides de dessin (étape 8) | « fonctionne bien » |
| La découpe elle-même | « droite et propre » — c'est l'APRÈS qui casse |
| Pipette — auto-désactivation après prise | « ce qui est bien » |
| Pipette — cercle bicolore (visée / active) | « c'est bien, ça permet de savoir quelle couleur on récupère » |

### Les constats

| N° | Famille | Constat | État |
|---|---|---|---|
| 1 | Intégrité | **Le spectre** — un trait effacé à la gomme RÉAPPARAÎT quand le lasso passe dessus. L'encre est partie de l'écran, le trait reste sélectionnable. | ✅ **CORRIGÉ** `7b5454a` — **FEU VERT RESSENTI de Reda le 2026-08-02** (« les tests sont concluants », re-testé dans les QUATRE modes : lasso, polygone, rectangle, ellipse — le polygone était son cas encore fautif). Mur nommé sur le translucide, cf. § ci-dessous |
| 2 | Géométrie | Un trait **sectionné perd sa forme et devient arrondi** (signalé deux fois : « toujours ce problème ») | ✅ **CORRIGÉ** `ae2d476` |
| 3 | Géométrie | Les **extrémités se déforment** quand on re-sélectionne un morceau déjà déplacé | ✅ **CORRIGÉ** `ae2d476` (même cause) |
| 3bis | Géométrie | *(trouvé par la garde, jamais testé par Reda)* Les **booléens** de sélection (⇧-lasso Ajouter, ⌥-lasso Retirer, Intersecter, Inverser) rendaient eux aussi l'embout rond — et l'écrivaient dans le document **persisté** | ✅ **CORRIGÉ** `ae2d476` — **FEU VERT RESSENTI de Reda le 2026-08-02** (« c'est ok test fait », sur le geste ⇧-lasso que la garde avait trouvé) |
| 4 | Sélection | Le **lasso ne suit pas le tracé** dessiné | à autopsier |
| 5 | Sélection | **Rectangle et Ellipse** ne produisent pas de rectangle / d'ellipse stricts (« Traits droits !!? ») | à autopsier |
| 6 | Sélection | La **sélection automatique est incompréhensible** | à cadrer |
| 7 | Sélection | La barre d'outils est une **usine à gaz** — 3 rangées empilées, « fonctionnalités bonnes mais mal structurées » | refonte UI |
| 8 | Sélection | Le modal **« Simplifier le tracé » ne se referme pas** après Appliquer | correctif |
| 9 | Pipette | Elle est **dans le bouton brosse** alors qu'elle appartient au panneau couleur | **arbitré → déplacer** |
| 10 | Pipette | Elle **reste armée quand on change d'outil** | correctif |
| 11 | Pipette | **Trop lente à afficher** ce qu'elle vise, et **zoom mauvais** — les couleurs de trait ne sont pas visibles, donc on ne peut pas viser | chantier |
| 12 | Habillage | Le **panneau Préférences est coupé** — la section Gestes déborde et n'est pas atteignable | correctif |
| 13 | Texte | Le texte **se déforme après validation** (« il se vectorise mais de manière très sale ») | **limite connue, mal annoncée** |
| 14 | Brosses | **Impossible de créer une brosse** — vérifié : aucune création dans `src/` | chantier |
| 15 | Brosses | Le Studio est **dans la barre latérale** au lieu du bouton Brosse | **arbitré → déplacer** |
| 16 | Brosses | L'habillage du Studio est loin de Procreate ; **et il n'a aucune annulation** (croix ✕ seule, pas de Cancel/Done) | chantier |
| 17 | Repères | Le déplacement vers un repère n'est **pas assez lisible** au zoom | **arbitré → vol continu** |

**Sur le n°13** : ce n'est pas un bug. Le texte est posé en **contours** redessinés
à la brosse courante (vague 8.7) ; les **glyphes pleins sont la tranche 8.8,
reportée avec son chiffre** (14-22 h, commit `1dc29cd`). Le bandeau le dit
(« Texte posé — 13 traits »). Le défaut réel est que **rien ne le prévient
avant** — le refus ne s'annonce pas, contre la règle UX.

---

## Arbitrages rendus par Reda (2026-08-02)

### A. Le vol de caméra vers un repère

> « un vol manuel mais continu, pas saccadé et fluide, oui donc pas de
> téléportation »

**Décision** : le saut devient un **vol continu**, avec la sensation d'un
mouvement fait à la main — pas un télépointage, pas un à-coup.

État du code au moment de la décision (`main.ts:15007`) : `allerA` passe déjà
par les cibles `tx/ty/tzoom`, donc par l'interpolation exponentielle de la
molette (~90 ms). **Ce n'est donc pas une téléportation** — mais c'est un *lerp
direct* : à fort zoom la caméra traverse le document en ligne droite pendant
qu'elle change d'échelle, ce qui défile trop vite pour être lu. C'est ce que
Reda ressent comme saccadé.

**Remède retenu** : trajectoire de **Van Wijk & Nuij (2003)** — dézoomer juste
assez pour que le trajet tienne à l'écran, se déplacer, puis rezoomer. Le vol
paraît plus court qu'une translation directe et il enseigne la géographie.

**Deux réserves à MESURER avant de promettre** :
1. Le vol traverse des zones jamais visitées → le **transitoire de zone froide**
   (artefact connu, tranche D) va se VOIR pendant le vol alors que le saut
   rapide le masquait. Un vol qui révèle un défaut est pire qu'un saut qui le
   cache.
2. **L'angle se pose d'un coup** (`setAngle` n'a pas de cible interpolée,
   arbitrage T22). Sur 90 ms ça passe ; sur un vol d'une seconde, un repère
   penché se redressera net au milieu. Le vol impose d'interpoler l'angle.

### B. La pipette

> « pipette dans couleur car BROSSE va être dédié à brosse »

**Décision** : la pipette **QUITTE** le bouton brosse et rejoint le panneau
Couleur. Pas de doublon — un seul chemin.

### C. Le Studio de brosse

> « il faut oui un studio de brosse complet presque comme celui de Procreate,
> mais tester ensemble les features de base de studio de brosse car le ressenti
> sous le stylet est à voir ensemble en direct »
> « studio de brosse doit être dans brosse pas dans la barre latérale »

**Décisions** :
1. Le **bouton Brosse de la barre du haut devient l'entrée dédiée aux brosses** :
   bibliothèque, puis Studio depuis la bibliothèque (le chemin de Procreate).
   Le Studio **quitte la barre latérale**.
2. Studio **complet, « presque comme celui de Procreate »**.
3. ⚠️ **Les features de base se testent EN DIRECT avec Reda, au stylet.** Le
   ressenti sous la Wacom ne se juge pas au banc. Ce chantier a donc des points
   d'arrêt obligatoires — il ne s'enchaîne pas en autonomie.

**Écart mesuré** (photos `docs/procreate-handbook/photos/brushes/` vs capture
de Reda du 2026-08-02) :

| Procreate | Nous |
|---|---|
| Brush Library : sets à gauche, brosses à droite, **aperçu de trait rendu par brosse**, bouton **+** | **aucune bibliothèque** |
| Studio **plein écran** | modal ~880×490 |
| **Aperçu vivant de la brosse** en haut de la colonne | rien |
| **15 sections avec icônes** | 8 sections, texte nu |
| **Drawing Pad = la moitié de l'écran** | bloc d'essai étroit |
| **Cancel / Done** | une croix ✕ — **aucune annulation** |

Le dernier point est un manquement à la règle UX de Reda (« jamais d'état sans
sortie ») : cinq curseurs bougés, aucun retour arrière. « Réinitialiser » remet
aux valeurs d'usine — ce n'est pas annuler une session de réglage.

**Découpage du chantier** (à chiffrer avant de promettre) : (a) bibliothèque
avec aperçus rendus · (b) créer / dupliquer / renommer / supprimer + persistance
· (c) déplacer l'entrée sur le bouton Brosse · (d) refonte du Studio plein écran
avec Cancel/Done.

---

## Ordre de traitement retenu

Principe : **réparer ce qui ment passe avant ajouter ce qui manque.** La
sélection prétend faire des choses et ne les fait pas ; les brosses sont
franchement absentes — frustrant, mais ça ne trompe personne.

1. **Le spectre** (n°1) — intégrité. Rien ne se juge sur un document qui ment.
2. **La géométrie des traits** (n°2, n°3) — autopsie d'abord : régression, ou
   chantier moteur-ordre resté à moitié ? Le verdict change le remède.
3. **La sélection** (n°4 → n°8).
4. **Les brosses** (n°14 → n°16) — avec ses points d'arrêt au stylet.
5. **La pipette** (n°9 → n°11) · **le vol de caméra** (n°17) · **le layout**
   (n°12).

---

## Mesures versées au dossier de gate

### Le garde d'arc devient plus sévère (effet de bord du correctif `ae2d476`)

Le garde d'arc dérive son seuil des drapeaux `capStart`/`capEnd`. Avant le
correctif, un morceau recoupé se déclarait « vraie extrémité » et recevait le
seuil **nul** réservé aux fuseaux — il était donc inerte là où sa propre
doctrine (`main.ts` §2bis) dit qu'il doit mordre.

Chiffré sur les **4 presets réels** plutôt qu'estimé (garde adverse, primitive
`bakeRadius` réelle, tracé de 1 000 px, coupe antérieure balayée au quart de px) :

| brosse | décision changée | amplitude max hors fuseau | dans le fuseau |
|---|---|---|---|
| Stylo (pen) | **1,00 %** des positions | 0,402 px d'arc | **0,818 px** |
| Pinceau (paint) | **2,99 %** | 0,904 px | **2,020 px** |
| Technique (tech, sans effilage) | **0,00 %** | 0,016 px | — |
| Surligneur (high, sans effilage) | **0,00 %** | 0,002 px | — |

> Le garde devient strictement plus sévère, d'un montant borné par la **chute de
> rayon sur le tronçon**. Seule une recoupe **à l'intérieur d'un fuseau** peut
> changer de verdict ; aucun trait entier n'est concerné.

Confirmé au navigateur : 12 coupes rapprochées autour d'une coupe antérieure,
A/B au stash **identique au trait près** (1 refus, 11 traits tranchés, 22
morceaux, 14 traits vivants — dans les deux cas).

### Bénéfice non demandé : couper puis recoller redevient neutre

`⌘J` exige les deux embouts exactement `false`. Avant le correctif, recouper un
morceau lui posait un `capEnd: true` menteur : l'aller-retour couper → recoller
rendait un trait à **bout rond**, et refusait des paires pourtant contiguës.

## Arbitrage rendu (2026-08-02, fin de journée)

**Le transitoire du déplacement** (« le trait partiellement effacé réapparaît en
plein pendant le déplacement puis la gomme posée dessus réapparaît ») : c'est le
comportement documenté du drag — la bande de gomme sort du champ LE TEMPS DU
GESTE (transitoire assumé, commentaire de `beginSelectionDrag`). Mesuré
identique avant/après le correctif du spectre (3 522 px, 28 créneaux).

**RENVERSÉ le jour même** : Reda a d'abord dit s'en accommoder, puis « Ah non
je veux que l'encre masquée reste masquée pendant le déplacement ».
✅ **LIVRÉ** (`8ce0ab1`) — **FEU VERT RESSENTI de Reda le 2026-08-02 soir**
(« oui on est bon ») sur les trois gestes : déplacer un
trait partiellement gommé (le trou suit pendant TOUT le geste, surligneur
compris) ; le prix connu du translucide : les croisements d'un surligneur
FONCENT pendant qu'on le déplace et redeviennent plats au lâcher. Chantier
d'origine — le mécanisme existe déjà dans le moteur : `liveErase` (la gomme VIVE
pendant le tracé) est rendu AVANT le champ, à l'index 0 du calque
(`layers.ts:604`), et écrit sa profondeur pour tout ce qui suit. Les bandes de
gomme en cours de DRAG doivent emprunter le même chemin : un mesh qui écrit le
depth sans couleur, dans un conteneur pré-champ, suivi par transform — et les
meshes de trait en drag reçoivent `uDepth` (le correctif du spectre appliqué au
site jumeau `main.ts:8082`). Tranche dédiée, après T2.

Repérage fait (2026-08-02, lecture seule) : `liveEraseMesh` (`main.ts:2492-2502`)
porte déjà `depthTest = true` + `depthMask = true` et `attachLiveErase` le place
à l'index 0 du root du calque (`layers.ts:604`, `:1180`, `:1262`) — rendu AVANT
le champ, donc son depth masque tout ce qui suit. La tranche : (a) au
`beginSelectionDrag`, les bandes `s.erase` (aujourd'hui : sorties du champ SANS
mesh, `continue`) reçoivent un mesh à profondeur écrite dans un conteneur
homologue de `liveErase`, UN PAR CALQUE (les gommes d'une sélection traversent
les calques — `bandesSoeurs`) ; (b) les meshes de trait du drag reçoivent
`uDepth` + `depthTest` ; (c) démontage sur TOUS les chemins de sortie du geste
(pointerup, pointercancel, Échap, Suppr, ⌘Z — leçon n°49). Conséquence
assumée, cohérente avec la demande : le trait déplacé subit AUSSI les gommes du
champ à sa position d'arrivée (le « passe sous la gomme invisible » du premier
signalement devient le comportement voulu — l'encre masquée est masquée par
TOUTE gomme plus récente, qu'elle voyage ou qu'elle reste).

## Décision de méthode (Reda, 2026-08-02, fin de journée)

**Le protocole reste inchangé : garde adverse BLOQUANTE avant chaque commit.**
La question « committer d'abord, garde après ? » a été posée (lassitude des
attentes, légitime), un compromis proposé (commit après banc vert, garde en
parallèle), et Reda a tranché : « on garde le même protocole ». Contexte qui
appuie la décision : ce jour-là les gardes ont attrapé DIX défauts réels avant
commit — dont quatre sur la tranche du drag que l'implémenteur ET
l'orchestrateur avaient manqués (le correctif qui se désarme au zoom pendant
une transformation, le surligneur hors couverture, la gomme noire opaque, le
rejeu anachronique). Si la question revient : la reposer avec les chiffres
d'une journée SANS trouvaille, pas avec une impression de lenteur.

## Arbitrage REPORTÉ (« pour une autre fois », Reda 2026-08-02)

**« Un trait déplacé devrait-il passer DEVANT (déplacé = dernière modification
= récent) ? »** Intuition de Reda, venue du modèle raster de Procreate (déposer
écrase les pixels, donc le déposé finit devant). Avis rendu et accepté pour
l'instant : cette règle entrerait en collision frontale avec « l'encre masquée
reste masquée » — rajeunir un trait déplacé le ferait passer devant SES GOMMES,
donc l'encre gommée réapparaîtrait au dépôt, en permanence (le spectre, mais
voulu). L'ordre de création reste sacré (doctrine moteur-ordre, leçon n°56) ;
le besoin explicite passe par **Arrange → Premier plan** (vague 6), le choix
d'Illustrator/Figma. Si le besoin revient souvent sous ses doigts : raccourci ou
préférence, jamais le défaut. À rejuger au gate global si le ressenti le
réclame.

## MURS NOMMÉS, NON FRANCHIS

### 1. Le spectre DEMEURE sur l'encre translucide (surligneur)

Le correctif `7b5454a` fait subir à l'aperçu de découpe le depth de son calque,
ce qui lui rend le trou de la gomme pixel. **Il est inerte sur une encre
translucide.**

Mécanisme exact (garde adverse, vérifié au source de Pixi) : `main.ts` pose
`host.filters = [alphaFilterFor(s.alpha)]` dès que `s.alpha < 1`. Un filtre rend
le conteneur dans une texture du pool, et `RenderTarget.defaultOptions` vaut
`{ stencil: false, depth: false }` — la RenderTexture **n'a pas de tampon de
profondeur**. Or sans tampon, le depth test **réussit toujours** (GL ES 3.0
§4.1.5). Le trou n'est pas restitué, sans erreur ni symptôme partiel.

**Ce n'est pas une régression** : le spectre translucide existait déjà. Trois
voies, toutes coûteuses, à mesurer avant de promettre :
1. porter l'alpha sur les meshes plutôt que sur le conteneur — **déjà documentée
   comme fausse** dans `main.ts` (coutures sombres aux embouts) ;
2. demander la profondeur sur la RenderTexture du filtre ;
3. renoncer au filtre pour l'aperçu.

### 2. La gomme MASQUE au lieu d'effacer — la racine commune

Arbitrage de Reda du 2026-08-02 : « la gomme est une gomme […] c'est effacé donc
effacé, je ne vois pas pourquoi cette gomme interagit encore avec d'autres ».

État actuel : la gomme pixel pose une bande invisible qui écrit sa profondeur.
L'encre reste intacte dessous — c'est ce qui rend la gomme nette à tout zoom.
Conséquence : la gomme est un OBJET du document, avec position et ordre, donc
elle participe aux sélections. Les deux comportements possibles sont mauvais :

| | conséquence |
|---|---|
| la gomme SUIT la sélection *(actuel, leçon n°53)* | le morceau déplacé arrive **dentelé**, mordu par une bande invisible |
| la gomme NE SUIT PAS | le morceau arrive **rebouché** (l'encre effacée réapparaît) et les trous restent orphelins — **c'est le bug que Reda avait lui-même signalé** et qui a fait écrire la leçon n°53 |

Mesuré : le déplacement d'une sélection est **identique** avec et sans le
correctif du spectre (3 522 px, 415 colonnes, 28 créneaux) — ce que Reda voit est
**préexistant**, pas introduit par `7b5454a`.

**La seule sortie qui supprime la question au lieu de l'arbitrer** : que la gomme
retire réellement l'encre de la géométrie. C'est un **booléen sur contours** —
et c'est **la même brique** que « le lasso doit être respecté » (constat n°4).
Les deux plus gros constats de Reda convergent donc sur UN seul chantier, celui
sur lequel la 3F.1 avait été revertée en juillet (leçon n°56).

## Défaut du parcours de gate lui-même

`parcours-gate.md` envoie chercher « **Bibliothèque** → Mémoire » et
« **Bibliothèque** → Brosse → Réinitialiser ». Le mot **n'existe nulle part
dans `src/`** : c'est le popover de la barre latérale (`tools.ts:1275`). Reda l'a
cherché pour rien. Corrigé le 2026-08-02.

## NOUVEAUX CONSTATS DE REDA — 2026-08-18

> Signalés en session, avec captures pour le n°18. À traiter DANS la loop.
> Chacun porte sa piste au code : elle est une HYPOTHÈSE à prouver au banc,
> jamais un diagnostic acquis (leçon n°95 — quatre bancs ont déjà validé un
> aperçu faux).

### 18. Le texte posé perd sa qualité — « la vectorisation est plus que médiocre »

Deux captures : à l'édition, « ONELOVE » est net, les angles du E, du L et du V
sont vifs. **Une fois posé (9 traits), les angles s'arrondissent et les
segments droits ondulent.**

**Ce n'est PAS l'aplatissement des courbes** : `TOL_DESSIN = 0,004 px de dessin`
(`src/texte.ts:773`), calibré pour tenir au zoom ×100, sous l'échantillonnage
MSAA. Vérifié au code.

**Piste** : une lettre posée devient un `StrokeRec` ORDINAIRE (`traitsDuBloc`,
`texte.ts:795`), donc elle traverse `smoothCenterline` (`src/tessellate.ts:213`)
— le **lissage spline conçu pour un tracé à main levée**. Appliqué au contour
d'un glyphe, il arrondit précisément ce qui doit rester vif. L'aperçu est net
parce qu'il est dessiné depuis la fonte ; le posé est mou parce qu'il est passé
par la moulinette du dessin.

**Oracle du banc** (pas des pixels) : comparer les points POSÉS au contour de la
fonte. Écart > tolérance = démontré, sans avoir à juger une capture.

**Correctif probable** : un drapeau « géométrie exacte » par trait, qui
court-circuite le lissage. ⚠️ À vérifier : que le LOD au zoom ne casse pas —
la ligne centrale est figée à la pose, c'est tout l'objet de `TOL_DESSIN`.


#### AUTOPSIE DU 2026-08-18 — confirmé, quantifié, et le correctif chiffré

**La chaîne est vérifiée** : `traitsDuBloc()` (`texte.ts:795`) → `poserLeBloc()`
(`texte.ts:1479`) → `hote.poser` (`main.ts:15045`) → `addStroke`. La brosse posée
(`main.ts:15066-15071`) porte `streamline: 0` et `bakedRadius: true` — mais
`bakedRadius` court-circuite **perfect-freehand SEULEMENT** (la passe 1). **La
passe 2 est INCONDITIONNELLE** (`tessellate.ts:879`, aucun test sur le drapeau).

Le commentaire de `hote.poser` dit « le streamline arrondirait les angles d'un M
ou d'un W » : **la précaution a été prise contre le mauvais lisseur.**

**QUANTIFICATION** — chaque sommet intérieur devient une Bézier quadratique dont
le sommet n'est que le point de CONTRÔLE : il n'est **jamais sur la courbe**.
Écart maximal = `0,5 · d · sin(θ/2)`, avec `d = min(l/2, dmax)` et
`CORNER_CLAMP = 16` px (`tessellate.ts:112`) :

| virage | écart de la ligne centrale |
|---|---|
| **90° (E, L), segments ≥ 32 px** | **5,66 px de dessin** |
| 69° (θ = 1,2 rad) | 4,52 px |
| **θ = 0,61 rad, segments ≥ 152 px** | **11,41 px ← le pire** |
| θ = 0,6 rad, segments de 100 px | 7,39 px |

À comparer à `TOL_DESSIN = 0,004` px : **le lissage est 1 400 à 2 850 fois moins
fidèle que l'aplatissement de la fonte qu'il vient défaire.** Les deux symptômes
de Reda sortent de cette table — les angles coupés (5,66 px sur un angle droit)
**et** les droites qui ondulent (sous 0,6 rad `dmax` devient **infini**, donc un
raccord doux entre deux longs segments dévie PLUS qu'un angle droit).

**QUICKSHAPE NE COURT-CIRCUITE RIEN** (question tranchée). Ses formes repassent
intégralement par `smoothCenterline`. Son mécanisme réel est la **DENSIFICATION**
— 17 points sur une droite, 65 sur une ellipse, 16 par segment de polyligne :
quand `l` est petit, l'écart s'effondre, et une droite reste droite parce que ses
points sont **colinéaires**. Le lissage n'est pas contourné, il est rendu
**inoffensif**. Réutilisable pour les glyphes ? Mécaniquement oui — mais c'est le
**mauvais** correctif : gonfler chaque lettre pour compenser un lissage dont on
ne veut pas.

**CORRECTIF — quelques lignes, mais PAS une seule**, car il n'existe aujourd'hui
aucun drapeau, aucune brosse spéciale, aucun chemin dédié :

1. `tessellate.ts:14-100` — champ `exactCenterline?: boolean` dans `BrushOptions`.
2. `tessellate.ts:879` (`tessellateStroke`) **ET** `tessellate.ts:846`
   (`centerlineFor`) — **LES DEUX, OBLIGATOIREMENT**. Le fichier documente
   lui-même (`:817-827`) que ces expressions vivent en double et que les
   désynchroniser **désaligne le SVG exporté de l'écran EN SILENCE** (leçon
   n°66). Le court-circuit est la branche `n <= 2` déjà écrite (`:214-222`) — à
   **EXTRAIRE**, pas à dupliquer une troisième fois.
3. `main.ts:15066-15071` — poser `exactCenterline: true` à côté de `bakedRadius`.

Suit **automatiquement**, vérifié : `tessOptionsFor` propage par spread (le LOD),
`persist.ts:60` range `brush` en entier (survit au rechargement), `bakedBrush`
(`tessellate.ts:411`) le conserve (un morceau de texte **découpé** garde le
drapeau).

⚠️ **NE PAS conditionner le court-circuit à `bakedRadius`** : tous les morceaux
DÉCOUPÉS le portent et sont aujourd'hui lissés exactement comme leur parent — les
en dispenser ferait diverger un morceau coupé de l'original intact, **c'est la
régression de la leçon n°56 rouverte**. Le drapeau doit être propre au texte.

⚠️ **NE PAS toucher à `CORNER_CLAMP` ni à `dmax`** : la géométrie est recalculée
AU RENDU depuis les points stockés — baisser la constante réécrirait
l'apparence de **tout le document existant**, rétroactivement, y compris les
traits à main levée déjà validés au gate.

**Site jumeau à énoncer** : `BROSSE_HORS_SIGNATURE` (`main.ts:7559`) est dérivée
de la structure (leçon n°79), donc le champ neuf entre **automatiquement** dans
`brosseSignature`. Souhaitable — un contour de glyphe *est* une autre brosse —
mais c'est un changement du regroupement « même brosse » à **annoncer**, pas à
découvrir.

**ZOOM/LOD : rien ne casse, et c'est vérifiable.** Les ancres du lissage ne
dépendent pas de `quality` (seul `steps` en dépend) ; le court-circuit donne
`m = n` et n'affecte pas le LOD des disques (`segmentsFor`). La ligne centrale
était **déjà figée à la pose** : on ne change pas ce contrat, on l'honore mieux.

**BANC — l'oracle existe déjà** : `centerlineFor(rec.points, tessOptionsFor(rec))`
rend LA ligne centrale de l'écran. Distance max entre ses points et la polyligne
source de `traitsDuBloc()`. **Aujourd'hui ≥ 5 px sur le L et le E ; après
correctif 0 EXACTEMENT** — le court-circuit est une recopie, l'égalité est au
BIT, pas « sous tolérance ». Un oracle sans epsilon ne se truque pas.
**Contre-preuve** : sur un trait à main levée du même document, l'empreinte doit
rester **bit-identique** — sans elle, un banc vert prouverait seulement qu'on a
désactivé le lissage partout. **Garde de prémisse** : asserter
`rec.brush.exactCenterline === true` sur les 9 traits d'abord, sinon on mesure 0
sur un chemin jamais emprunté (le défaut exact de la leçon n°95).

### 19. Le trait qui SORT DU CADRE fait des escaliers et perd sa pression

Mots de Reda : « avec le stylet, si le trait sort du cadre il perd toute logique
et pression — au lieu d'être ondulé comme le trait fait sur ma tablette, il fait
des escaliers et perd sa pression ». Testé à la Wacom.

> ⚠️ **CAUSE RACINE TRANCHÉE (autopsie du 2026-08-18) — ce n'est AUCUNE des deux
> pistes de première lecture. C'est QUICKSHAPE QUI SE DÉCLENCHE TOUT SEUL.**

**Le mécanisme, vérifié ligne à ligne** : le déclencheur QuickShape vit dans le
ticker rAF (`main.ts:13135`), donc il tourne **même quand plus aucun événement
n'arrive** :

```ts
if (drawing && !quickShaped && livePoints.length > 7 && performance.now() - lastInputT > 550)
```

Or `lastInputT` n'est rafraîchi qu'en **un seul endroit** (`main.ts:11220-11224`)
et **seulement au-delà d'un seuil de 3 px**. Il est donc périmé dans **DEUX**
situations que le code ne sait pas distinguer :

1. la pointe est **tenue immobile** — QuickShape voulu ;
2. les `pointermove` **ont cessé d'arriver** — le stylet est sorti.

Le projet documente déjà lui-même que ce trou existe pour de bon
(`main.ts:11815-11820` : « `setPointerCapture` peut échouer, stylet sorti de
proximité, et le relâché arrive alors hors du canvas, sans `pointerup` ni
`pointercancel` »).

**Ce que QuickShape fabrique alors**, sur un tracé ondulé qui n'est ni droit ni
fermé ni un arc (`quickshape.ts:372-381`) — et les DEUX symptômes de Reda en
sortent, chacun par son mécanisme :

| symptôme | mécanisme |
|---|---|
| **les escaliers** | `sommets` = Douglas-Peucker à `tol = max(6, diag×0,045)` → 2 à 8 segments rigoureusement droits |
| **la pression perdue** | `press = meanPressure(points)` — **une seule constante**, recopiée dans tous les points par `polyPoints` |
| **« il perd toute logique »** | `quickShaped` est verrouillé : tout `pointermove` suivant part dans la branche d'ÉDITION DE FORME (`main.ts:11119-11190`) |

Et les angles restent **vifs** parce que `polyPoints` densifie à 16 points par
segment : `smoothCenterline` (`d = min(l/2, dmax)`) ne peut plus les arrondir.
C'est pour ça que ça ressemble à un escalier et non à une courbe grossière.

Le trait finalisé (`main.ts:11482`) est construit depuis `livePoints`,
c'est-à-dire depuis la forme cristallisée : **le document garde les escaliers.**

**Aggravant, et c'est la règle UX de Reda prise en défaut** : `quickShaped`
n'est ni dans `debug.frame` (`main.ts:13306`) ni dans `__encre`
(`main.ts:16150`). Une cristallisation est **totalement muette** — indiscernable
d'un moteur cassé. Même motif que « le cutter ne marche pas ».

**CORRECTIF — deux lignes, pas un chantier.** La condition doit exiger la preuve
d'une pointe **PRÉSENTE**, pas l'absence d'événements : un `lastMoveT` rafraîchi
à **CHAQUE** `pointermove` (donc **avant** le seuil de 3 px, vers
`main.ts:11216`), et exiger en plus `now - lastMoveT < ~100 ms`. Immobile = des
moves arrivent avec un petit déplacement ; disparu = plus de move du tout. Le
seuil de 3 px reste ce qu'il est : il mesure l'immobilité, pas la présence.
+ exposer `quickShaped` dans `debug.frame` et `__encre` (sans ça le correctif
est invérifiable et la prochaine occurrence sera de nouveau muette).

⚠️ **Ne PAS se contenter d'allonger les 550 ms** (le trou peut durer plusieurs
secondes) ni de désactiver QuickShape (fonctionnalité validée).

**Banc — l'oracle est la donnée rangée, jamais l'écran** : geste sinusoïdal à
pression variable **explicite**, puis **600 ms sans aucun événement** en laissant
tourner le rAF, puis relâché. Sur `strokes[last].points` : changements de
direction **≤ 8**, et 3ᵉ canal **constant AU BIT**. **Contre-preuve** : le même
geste SANS la pause doit rendre ≥ 50 changements de direction ET un 3ᵉ canal
variable.

#### Le `|| 0.5` : défaut latent RÉEL, mais ce n'est PAS ce que Reda a vu

La piste `ev.pressure || 0.5` est confirmée comme **code**, infirmée comme
**cause** : son effet exigerait que le stylet livre `pressure === 0` *pendant que
des événements arrivent encore*. Le mécanisme QuickShape explique le symptôme en
entier sans rien supposer du navigateur.

Elle reste à corriger, et **par la STRUCTURE** (leçon n°94) — `grep -rn "\.pressure" src/`
rend **7 sites, dont 5 portent le défaut** :

| site | à traiter |
|---|---|
| `main.ts:10893` (posé), `:11204` (coalescés), `:11209` (repli) | **oui** |
| `brushstudio.ts:672` — chemin séparé, même défaut | **oui** |
| `ajust.ts:3007` — rayon du masque d'entrée | **oui** |
| `debug.ts:93` — lecture brute | non, c'est l'instrument |
| `tessellate.ts:748` — en aval | non |

Les cinq doivent passer par **UN SEUL** helper `pressionDe(e)`, sinon la liste
sera refaite de mémoire au prochain ajout.

**LE PIÈGE À NE PAS RATER** : le discriminant est `pointerType`, **jamais la
valeur**. Par spec, souris et tactile rendent **exactement 0,5** en état de
boutons actifs — donc `|| 0.5` est déjà un **no-op** pour eux pendant le dessin.
Règle propre : `pointerType === 'pen'` → prendre `e.pressure` tel quel, et si
elle vaut 0 alors que `e.buttons !== 0`, **tenir la dernière pression valide du
trait** (continuité) plutôt qu'injecter une constante ; sinon → défaut 0,5.
Le helper doit **garder** la neutralisation NaN (`pressure.ts:546`).

⚠️ **PIÈGE DE BANC, à traiter AVANT le correctif** : un `PointerEvent` synthétique
construit sans `pressure` vaut **0**. Tous les bancs à événements synthétiques
reposent donc aujourd'hui, en silence, sur le `|| 0.5`. Retirer le défaut sans
forcer `pressure` explicitement dans les bancs **les change tous**, et aucun
typecheck ne le verra.

**Bonus dans le même diff** : le commentaire `ajust.ts:3005-3006` affirme
« souris et tactile rendent 0 ». C'est **faux** (la spec impose 0,5). Un
commentaire faux fabrique la prochaine erreur.

### 20. « La zone de dessin est très large » — TRANCHÉ : ce n'est PAS un défaut

Question de Reda. **Verdict de l'autopsie du 2026-08-18 : c'est bien le cadre du
bloc de texte, mais c'est un CADRE DE COLONNE, et son rôle est légitime.**

**Ce qui est confirmé au code.** Le cadre bleu n'est pas calculé sur le texte du
tout — `texte.ts:988` : `const largeurD = c.bl * c.zoomBase`, où `bl` et
`zoomBase` sont posés **une fois pour toutes à l'ouverture** (`texte.ts:1441-1449`,
`const largeurEcran = 460`). Donc `largeurD = 460 px de dessin, CONSTANTE` :
« O », « ONELOVE » ou trois paragraphes donnent **le même cadre**. Seule la
hauteur suit le contenu.

**Et c'est son rôle** : `c.bl * c.zoomBase` est exactement le paramètre `largeur`
passé à `composer()`, qui pilote le **retour à la ligne** (`texte.ts:680`),
l'**alignement** (`:730-735`) et la **justification** (`:728`). Il porte deux
poignées de redimensionnement (`:1003-1009`) dont le commentaire dit : « ils
changent la FORME de la boîte, donc le retour à la ligne — jamais la taille du
texte ». C'est un cadre de texte au sens InDesign/Procreate.

**Le chiffre colle** : `etat.taille = 64` par défaut ; « ONELOVE » ≈ 7 × 64 ×
~0,67 ≈ **~300 px** d'encre → écart ≈ **150-170 px**, exactement ce que Reda a
relevé.

**Ma piste « advance width vs bbox d'encre » est INFIRMÉE** — de deux ordres de
grandeur : `mise.lignes[].largeur` (`texte.ts:750`) EST déjà l'avance
typographique, espaces de fin retirés, et l'écart entre l'avance du dernier « E »
et son encre vaut quelques px, pas 150.

**La lecture « surface de dessin » est INFIRMÉE nettement** : `resizeTo: window`
(`main.ts:438`) + `#app { position: fixed; inset: 0 }` + `body { margin: 0 }`. Le
canvas fait **exactement** la fenêtre. Aucune zone morte.

**Discriminant vérifié sur les captures de Reda** : le cadre à poignées rondes
apparaît sur la capture d'ÉDITION (panneau Texte ouvert) ; après la pose
(« Texte posé — 9 traits ») il n'y a plus de cadre. C'est donc bien le cadre de
composition, pas la bbox de sélection (`selectionBBoxWorld`, `main.ts:8589`, qui
est serrée).

**Ce qu'il ne faut PAS faire** : poser `largeurD = max(lignes[].largeur)`
supprimerait la colonne — plus de retour à la ligne réglable, plus de
justification (`:728` diviserait par zéro), poignées sans objet, alignement
centré/droite devenu l'identité. **Ce serait retirer une fonctionnalité pour
répondre à une question.**

**Ce qui manque vraiment est un INDICATEUR** (règle UX de Reda : rien ne dit que
ce rectangle est une largeur de retour à la ligne réglable). Trois pistes, par
ordre de rapport :
1. **un second repère fin et atténué à `max(lignesPos[].largeur)`** dans le même
   `dessinerTexte` — « voici la colonne, voici l'encre », ~6 lignes, aucun
   changement de comportement ;
2. **un « ajuster à l'encre »** (double-clic sur une poignée) qui pose
   `bl = max(lignesPos[].largeur) / zoomBase` — explicite et réversible ;
3. **ne pas figer 460 px** : dimensionner la colonne d'ouverture sur la vue. À
   arbitrer — le chiffre n'est justifié par aucun commentaire.

**Banc — l'instrument existe déjà, aucune capture** : `__encre.texte().composition`
expose `bl`, `zoomBase`, `lignesPos: [{x0, largeur, y}]`. Mesure :
`écart = bl × zoomBase − max(lignesPos[].largeur)` ≈ 150-170 px, et **strictement
inchangé** entre « O » et « ONELOVE » — c'est cette **invariance** qui prouve que
le cadre ne suit pas le texte, là où une mesure unique ne prouverait rien.
**Contre-preuve** : tirer une poignée → `bl` change, `lignesPos[].largeur` non.
**Discriminant de la lecture 2** : `app.canvas.width / resolution` contre
`window.innerWidth`, égalité exacte.

## AUDIT QUICKSHAPE — 2026-08-18

> Ouvert par le constat n°19 : le déclencheur confond « pointe immobile » et
> « pointeur disparu ». L'audit élargit la question — **quels autres états
> arment QuickShape à tort, ou le laissent sans sortie ?**
>
> ⚠️ **Deux constats de l'audit ont été VÉRIFIÉS et l'un est à moitié faux.**
> Ce qui suit porte la correction. Un rapport d'agent n'est pas une mesure.

### D1 — Le seuil de 3 px cristallise un trait qui n'a jamais cessé de bouger

`main.ts:11216-11224` : `holdX/holdY` **et** `lastInputT` ne sont rafraîchis
qu'au franchissement de 3 px écran. Une pointe qui avance à moins de
**3 px / 550 ms ≈ 5,5 px/s à l'écran** ne rafraîchit **jamais** l'horloge — et
`main.ts:13135` déclenche sur un geste en pleine course.

**Le régime à risque est le DÉZOOM, pas le zoom** : le seuil est en px ÉCRAN
(`e.clientX`), il ne se convertit jamais en px de dessin. À fort zoom la même
course document donne plus de px écran, donc le seuil est franchi plus
facilement. C'est en vue large qu'un grand geste document vaut peu de px écran.

C'est **le même mécanisme que le n°19** — `lastInputT` ne sait pas ce qu'elle
mesure — par l'autre bout : là par disparition du pointeur, ici par lenteur de
la main. **Même diff.**

**Banc** : 12 `pointermove` d'1 px espacés de 250 ms (4 px/s), 3 s, sans
interruption → `__encre.quickShapeVu() !== null` alors que la pointe n'a jamais
été immobile. **Contre-preuve** : les mêmes 12 moves à 4 px d'écart → `null`.
Seule la vitesse change : le banc isole bien le seuil.

### D2 — `quickShaped` et `shapeState` survivent à leur geste (leçon n°49)

VÉRIFIÉ : remis à zéro **au seul `pointerdown`** (`main.ts:10919-10920`). **Ni**
`endStroke` **ni** `cancelStroke` **ni** `abortGestures` ne les touchent — alors
que ces trois fonctions remettent explicitement `liveIsErase`, `eraseScope`,
`liveDirty`, `cumulPressionActif`, `assistArme`, **en citant la leçon n°49 trois
lignes plus haut** (`main.ts:11584-11587`). Deux drapeaux de geste échappent à
une doctrine écrite juste au-dessus d'eux.

**Conséquence mesurable** : `__encre.quickShapeVu()` rend la forme du geste
**PRÉCÉDENT** entre deux traits. La sonde ment (leçon n°46).

**Banc** : trait A cristallisé en ellipse → relâché → `quickShapeVu()` doit
rendre `null`, rend `'ellipse'`. Une ligne d'assertion.

### D3 — La sonde ne distingue pas « rien cristallisé » de « verrouillé sans forme »

`main.ts:13136` pose `quickShaped = true` **avant** l'appel ; `shapeState` n'est
écrit que si une forme sort. Or `quickShape()` rend `null` sur tout gribouillis
non classifiable — **le cas le plus fréquent**. Le geste est alors **verrouillé
pour de bon** (plus de prédiction `main.ts:13195`, plus de Ruler Snap au lâcher
`main.ts:11469`, jamais de seconde tentative), mais `quickShapeVu()` rend `null`
— indiscernable de « rien ne s'est passé ».

`quickShapeVu()` existe donc bien (`main.ts:17093`) ; **c'est `quickShaped`, le
drapeau qui VERROUILLE, qui n'est exposé nulle part** — ni `__encre`, ni
`debug.frame`.

### D4 — Aucune sortie AU CLAVIER (⚠️ la prémisse de l'audit était fausse)

**CE QUI EST FAUX dans le rapport** : « `cancelStroke()` n'a aucun appelant,
c'est du code mort ». **Il en a un** — `src/nav.ts:630`, via
`hooks.cancelStroke()` câblé en `main.ts:3550`. Le grep de l'agent ne portait que
sur `main.ts` et a manqué l'indirection par les hooks.

**CE QUI RESTE VRAI, et c'est ce qui compte pour Reda** : cet appelant est
`nav.ts:630`, dans une branche **`e.pointerType === 'touch'`, à DEUX DOIGTS**.
Il n'existe donc **aucune sortie au stylet ni à la souris**.

Et la chaîne d'Échap (`main.ts:16060-16090`) traite `lassoActive` et `cutActive`
mais **n'a aucune branche `drawing`** — alors que son propre commentaire
revendique « UN TRACÉ EN COURS S'ANNULE ICI (T5) ». C'est vrai du tracé de
**lasso** seulement. **Un commentaire qui fait croire à une sortie qui n'existe
pas pour la brosse.**

**Conséquence pour Reda, à la Wacom** : une cristallisation non voulue ne
s'annule que par ⌘Z **après** avoir relâché — et ⌘Z est verrouillé pendant le
geste (`main.ts:3496`). Il doit terminer un trait qu'il sait faux, puis le
défaire.

**Correctif** : câbler `cancelStroke()` dans la chaîne d'Échap. La fonction
existe et marche déjà ; elle est simplement inatteignable au clavier.

**Et il n'y a aucun interrupteur** : rien dans `prefs.ts` ni `tools.ts`.
QuickShape est armé en permanence, sans réglage.

### D5 — La GOMME est cristallisable — À ARBITRER PAR REDA

La condition `main.ts:13135` ne teste **ni** `liveIsErase` **ni** l'outil
courant. Une bande de gomme — invisible par construction — peut devenir une
ellipse parfaite ou une polyligne. Chez Procreate QuickShape s'applique bien à la
gomme, donc ce n'est pas forcément un défaut ; mais c'est la conjonction la plus
dangereuse avec le n°19 : **un effacement redressé en droite ne se voit sur
rien.**

### D6 — HYPOTHÈSE NON TRANCHÉE : un blocage du fil principal > 550 ms

Cuisson de chunk, composite, flush de persistance, GC. Non tranchable au code :
dépend de l'ordre navigateur entre les `pointermove` mis en file et le callback
rAF de la frame de reprise. Banc possible (bloquer le fil 700 ms en plein geste
synthétique), **compté comme hypothèse, pas comme défaut**.

### D7 — ÉLIMINÉ, listé pour que personne ne le re-cherche

`livePoints.length > 7` porte bien sur du réel : `main.ts:13135` s'exécute
**avant** l'ajout du suffixe de prédiction (`:13195`) et son retrait (`:13216`).
Redimensionnement, rechargement, undo : RAS côté QuickShape — `shapeState`
n'entre ni dans l'History ni dans la persistance, et ⌘Z est verrouillé pendant le
geste. La seule fuite est D2, **entre** deux gestes.

### D8 — Les deux chiffres qui pilotent tout ne sont documentés nulle part

550 ms et 3 px : **aucune** justification écrite, aucune mesure, aucune source —
ni le handbook, ni `docs/recherche-procreate.md`. Deux constantes qui règlent un
comportement **destructif** (elles remplacent le tracé de l'utilisateur) sans une
ligne pour dire d'où elles viennent. C'est ce qui a rendu **D1 invisible pendant
toute la vague 8**. Le correctif de D1 pose le chiffre **et** sa raison.

### Ordre retenu

1. **D2 + D4** — des une-lignes dans des fonctions qui existent déjà. Aucun
   arbitrage : elles réparent des doctrines que le projet a lui-même écrites.
2. **D1 + constat n°19** — même diff, même mécanisme.
3. **D3 + D8** — l'instrumentation, sans quoi rien de ce qui précède n'est
   vérifiable.
4. **D5** — attend un mot de Reda.

## BLOQUANTE T3 — la passe transverse tourne sur TOUS les candidats (2026-08-18)

> ⚠️ **Trouvée par la garde adverse APRÈS le commit `ebef639`.** L'orchestrateur
> avait fait la passe lui-même, l'agent restant muet, et avait conclu « fast-path
> neutre ✓ ». Il regardait le RÉSULTAT, qui est neutre ; la garde a mesuré le
> CHEMIN, qui ne l'est pas. **Le protocole avait raison, le raccourci non.**

### Le défaut

`src/main.ts:5159-5179` — le `if (transverse)` est placé **après** le seul
`continue` qui protégeait la zone chère. Les deux sorties dégénérées (`!anyIn`,
`!anyOut`) ont été déplacées **APRÈS** `polyToStrokeLocal`, `bakeRadius` et
`sectionsTransverses`.

Or `transverse = !s.thicknessLocked` : le verrou est éteint **par défaut**. Donc
pour tout trait ordinaire, chaque candidat paie :
- `polyToStrokeLocal` — une copie de 2402 nombres, **exactement la copie que le
  commentaire de `selectByLasso:5060` dit avoir supprimée** (« ~96 Mo transitoires
  par geste ») ;
- `bakeRadius` par candidat ;
- un tableau par point dans `sectionsTransverses`.

**Le pire cas est le geste nominal** : entourer un dessin sans presque rien
chevaucher.

### Les mesures (semis 6000, dézoom ×0,10, lasso à main levée de 1201 sommets)

| | HEAD | T3 |
|---|---|---|
| plus longue tâche au relâché | **64 ms** puis < 50 | **115 / 96 / 95 ms** |
| `selectByLasso` chronométré | — | **97 ms, dont ~55 de `sectionsTransverses`** |

`candidats 619 · aCheval 20 · enfermes 535 · dehorsProches 64` →
**599 sur 619 (96,8 %) paient la passe pour ressortir sur le chemin neutre.**

Coût de la chaîne T1→T2 par trait (`__encre.transverseOracle`) : 0,068 ms
(13 pts / 1201 sommets) · **0,63 ms** (400 pts / 300 sommets) · **2,05 ms**
(400 pts / 1201 sommets). Sur de vrais traits, 300 à 500 traits enfermés =
**0,2 à 1 s de gel au relâché**. C'est la RÈGLE N°1 en défaut.

### Le correctif retenu

**Conditionner la passe chère à la proximité de la FRONTIÈRE, pas à
l'appartenance.** Une grille uniforme des arêtes du lasso construite une fois par
`selectByLasso` (O(sommets)) ; dans la boucle de classification, lever `anyBord`
quand le disque de rayon `rEcr` d'un point atteint une cellule portant une arête ;
n'entrer en `polyToStrokeLocal`/`bakeRadius`/`sectionsTransverses` que si
`anyBord`.

**Le cas de Reda est préservé** : le lasso qui LONGE un trait pour n'en prendre
que la demi-largeur a tous ses points près de la frontière. Les enfermés-et-loin
retombent au coût de HEAD.

### Les six signalements joints

1. **`main.ts:5096-5099` + `5145-5153`** — le commentaire « fast-path neutre »
   est FAUX hors Thickness Lock : c'est le RÉSULTAT qui est neutre, pas le
   CHEMIN. C'est ce commentaire qui autorisera la prochaine régression. À
   réécrire avec la bloquante.
2. **`main.ts:4802` (`decoupeTransverseUtile`) + `transverse.ts:622` — HAUTE
   PRIORITÉ, PLUS GRAVE QU'ANNONCÉ.** La saturation de largeur ne touche pas que
   la SONDE : elle frappe la **production**. Mesuré — sur un lasso qui ne mord
   que **0,3 px** d'un trait de 40, les deux rubans rendent `largeurMax: 40`
   (règle « aux bouts vrais à embout rond, rayon plein »). Le garde dégénère en
   « il existe un pris et un reste » et ne peut **JAMAIS** refuser sur un trait à
   embouts ronds ; sa branche de repli n'est **jamais exercée**. Seul
   `mordLaLargeur` filtre encore, et il est seul. → mesurer la largeur **hors des
   deux points d'embout**, ou porter le seuil sur les sections. **Ne pas bâtir le
   seuil de T4 dessus.**
3. **`main.ts:5183-5195` → `buildPreviewHost`/`retessPreview`** — le nombre de
   rubans est linéaire en DENTELURE du lasso : mesuré 2 / 32 / 128, et **400
   rubans pour UN trait** à 200 dents (16 ms). Or `PREVIEW_MAX` calibre son
   plafond sur des tronçons LONGITUDINAUX, bornés par les croisements de la
   médiane. Et `retessPreview` tourne **DANS LE TICKER**, reconstruit un parent
   entier par frame, et `gestureActive()` ne couvre **ni wheel ni pinch** :
   zoomer sur une sélection transverse peut tesseller 400 rubans en une frame.
   → borner les rubans par trait (repli longitudinal ANNONCÉ au-delà de N), ou
   budgétiser `retessPreview` au ruban.
4. **`main.ts:5138-5144`** — sous plafond, le cas NEUF de la tranche
   (`!anyIn && anyNear` : médiane dehors, largeur mordue) tombe par `if (anyIn)`
   **sans teinte, sans `rabattus++`, sans un mot**. Refus muet de la promesse de
   T3 au-delà du 64ᵉ aperçu. → le compter dans `rabattus`.
5. **`main.ts:6714-6748` + `6795`** — la justification écrite (« le sens SÛR pour
   `remove`/`inter` : le trait sort de la sélection ») est **FAUSSE** pour `inter`
   et `add` : avec `anc = plein` et `frais` converti en `plein`, `composerEtats`
   rend `plein` — le trait reste sélectionné ENTIER, l'inverse de ce qui est
   demandé, et le glissement suivant emporte tout. Annoncé par le toast donc pas
   silencieux, mais **la raison est fausse** et autorisera d'étendre le repli.
   Second point : `transverses` compte **deux fois** le même trait quand il est
   transverse des deux côtés.
6. **`main.ts:4740` (`MORSURE_MIN_PX`)** — un seuil en px ÉCRAN décide d'une
   mutation du DOCUMENT, alors que `decoupeUtile` compare arc et rayon en px de
   dessin, indépendamment du zoom. Le même geste sur la même géométrie coupe ou
   ne coupe pas selon la caméra. Annoncé provisoire (T4) : **à ne pas geler**.
7. **`main.ts:16814` et `16818`** — les sondes `transverse`/`transverse2` disent
   encore « Aucun appelant encore » / « le lasso ne branche qu'en T3 » : périmé
   par cette tranche même, **et c'est cette phrase qui justifiait leur laxité**.

### Ce que la garde a confirmé sain

- **`pointermove` et le ticker : RAS.** `selectByLasso` n'a que deux appelants,
  tous deux au relâché. (Mais une entrée indirecte dans le ticker via
  `retessPreview` — signalement 3.)
- **`rEcr` n'est pas un vecteur de blow-up** : l'index est interrogé sur la bbox
  monde du lasso et les bbox stockées portent déjà la marge `brush.size` — la
  bande élargie et l'index sont cohérents. Vérifié à zoom extrême : 0 candidat.
  Il est le **multiplicateur** du gaspillage, pas sa cause.
- **`PREVIEW_MAX` et `n < 2` : les deux AVANT le clip, dans le bon ordre.**
- **`runsTransverses` : sain.** Tableaux toujours neufs, et le seul trou possible
  (marque perdue) va dans le sens SÛR.
- **`appliquerBooleen` : mécanique correcte dans les TROIS modes** — aucun
  `RubanTransverse` ne peut atteindre `runsVersIntervalles`. C'est la SÉMANTIQUE
  annoncée qui est fausse (signalement 5).

## À VÉRIFIER PAR REDA AU GATE — la prémisse matérielle du correctif n°19

> Signalement S1 de la garde adverse. **30 secondes, sans changer une ligne** —
> et c'est la seule chose qu'aucun banc ne peut prouver à sa place.

Tout le correctif du constat n°19 repose sur une propriété du MATÉRIEL :
**une pointe posée et tenue immobile continue d'émettre des `pointermove` de
tremblement.** Vrai d'un stylet et d'un doigt (le numériseur échantillonne),
faux d'une souris — d'où l'exemption `liveType === 'mouse'`.

Le banc **ne peut pas falsifier cette prémisse** : son `maintenir()` FABRIQUE le
tremblement (un déplacement d'1 px toutes les 15 ms via CDP). Le cas 4 « NEUTRE »
prouve donc que le code réagit au tremblement, **pas que la Wacom de Reda en
produit**.

**Si la prémisse est fausse sur sa machine, le correctif TUE QuickShape au
stylet** — une régression aussi visible que le bug corrigé, et parfaitement
invisible aux deux bancs verts.

**Le test** : touche `d` (overlay d'entrée), poser la pointe sur la tablette,
tenir sans bouger. Attendu :
- `events/s` reste **> 10** (le tremblement existe) ;
- la ligne `quickshape` — ajoutée par ce diff même — passe à **VERROUILLÉ**
  après ~550 ms.

Si `events/s` tombe à 0 sur une pointe posée, il faut revoir la condition de
présence pour le stylet (et l'exemption souris devient le chemin par défaut).

## DETTE D'INSTRUMENT — `quickShapeVu()` devient muette après le relâché

Signalement S3. `finQuickShape()` corrige D2 (la sonde qui rendait la forme du
geste PRÉCÉDENT) en rendant `quickShapeVu()` aveugle hors geste. Les bancs actuels
sont sains — ils lisent tous AVANT le relâché — mais `docs/corpus-bancs.md`
désigne `quickShapeVu` comme oracle de **7 cas encore à écrire** (J19-J24, Q25),
dont plusieurs se lisent naturellement APRÈS le lâcher.

**Correctif proposé, hors chemin chaud** : garder `quickShapeVu()` = le geste EN
COURS, et ajouter `dernierQuickShape()` = le dernier geste ACHEVÉ, remis à zéro
au `pointerdown`. D2 reste satisfait (plus de fuite entre deux traits) sans
perdre l'oracle post-hoc.

## ARBITRAGE DE RESSENTI POUR REDA — les 550 ms du maintien QuickShape

Requalification par la garde (S4), et elle a raison contre ma lecture : **D1
n'est pas une dette, c'est la SPEC.** « Déplacement net < 3 px pendant 550 ms »
est la définition même du geste QuickShape, et Procreate cristallise ainsi. Le
cas réel que ça attrape n'est pas « une main à 5,5 px/s » — c'est **l'utilisateur
qui marque une pause, pointe posée, pour repositionner son bras**, et c'est
fréquent.

Le seul chiffre discutable est donc `QS_MAINTIEN_MS = 550`, **non sourcé** (leçon
n°99) et **court** — Procreate est ressenti autour d'1 s. À poser au dossier de
gate avec `QS_IMMOBILE_PX = 3`, pas à trancher dans un diff mono-sujet.

## SIGNALEMENT 3 DE LA GARDE T3 — TRANCHÉ : réel, mesuré, mais hors de portée de la main

> Passe de garde du 2026-08-18, sur worktree jetable depuis `ccbd299`, avec A/B
> strict (même document neuf, même zoom de départ). **Ce ne sont pas des
> déductions.**

### Le mécanisme est CONFIRMÉ, les trois maillons

- `main.ts:13241` — `retessPreview()` est bien dans le ticker.
- `main.ts:12051-12073` — il reconstruit **un parent ENTIER par frame** :
  `buildPreviewHost` boucle sur TOUS les rubans du parent, un `tessellateStroke`
  + un `meshFromGeo` + un `addChild` chacun. **Rien ne borne ce nombre** :
  `PREVIEW_MAX = 64` plafonne les **parents**, jamais les **rubans**.
- `main.ts:3536` — `gestureActive()` ne couvre **ni molette ni pincement**.

Atténuation non notée jusque-là : le déclencheur n'est pas la frame mais la
**dérive de zoom** (`|log(zoom/v.zoom)| > 0.3`, remise à zéro après chaque
reconstruction). C'est « un parent par frame tant que le zoom dérive », pas
« 400 rubans à chaque frame ».

### L'attribution, par un contrôle qui isole

Même document, **8040 rubans d'aperçu vivants** :

| geste | pire frame | frames > 33 ms |
|---|---|---|
| REPOS (caméra immobile) | 18,4 ms | 0 — *les 8040 meshes ne coûtent rien à rendre* |
| PAN (caméra très mobile, zoom INCHANGÉ) | 24,9 ms | 0 — *même charge, zéro coût* |
| **ZOOM** (le seul déclencheur) | **85 ms** | **49 frames consécutives entre 38 et 85 ms** ≈ 2,5 s à 12-25 fps |

Le pan est le contrôle parfait : il isole `retessPreview` sans rien changer
d'autre. Et deux détails : le coût **monte** avec la profondeur du zoom (le LOD
se raffine), et la queue à 30 ms **survit à la fin du geste**.

### La gravité : NON, ce n'est pas atteignable à la main

| geste | rubans/parent | écart au contrôle |
|---|---|---|
| lasso nominal (rectangle) sur 40 traits | 3 | gratuit |
| **gribouillis d'ombrage réel** (25 allers-retours) + lasso droit | 51 | gratuit |
| **le pire plausible construit** : 16 gribouillis superposés, lasso tranchant l'ombrage en son milieu — 781 rubans | ~52 (un à 103) | **−6,9 ms**, indiscernable |
| peigne délibéré 40 dents | 81 | 2 frames > 33 ms |
| peigne délibéré 100 dents | 201 | **38 à 45 frames sur 63** |

**La falaise est entre 41 et 81 rubans par parent.** Il faut que le bord du lasso
traverse le MÊME trait 40 fois et plus, sur des dizaines de traits — un peigne
délibéré ou des taps polygonaux posés exprès. Ni le tremblement de la main, ni
l'ombrage, ni le geste-phare de T3 (le lasso qui LONGE un trait, mesuré à ~50
rubans) n'y arrivent. **Facteur 4 entre le pire geste plausible et le premier
coût mesurable ; facteur 10 avant que ça se ressente.**

### ⚠️ UN DES DEUX CORRECTIFS PROPOSÉS EST MESURÉ INEFFICACE

**« Repli LONGITUDINAL annoncé au-delà de N » NE MARCHE PAS.** Les peignes à 100
et 200 dents rendent 201 et 401 rubans **par le chemin longitudinal** —
`decoupeEnAttente()` y rend `transverse: false`. Le clip longitudinal est lui
aussi linéaire en croisements de la médiane. La garde précédente avait supposé
qu'il était le chemin sobre ; **il ne l'est pas.** Une tranche entière aurait été
dépensée sur ce repli.

**« Étendre `gestureActive()` » : à écarter aussi.** Ça verrouillerait ⌘Z et les
taps 2/3 doigts à chaque coup de molette (régressif et hors sujet), ça ne ferait
que **déplacer** la saccade — qui survit déjà au geste —, et l'aperçu garderait
un LOD faux pendant tout le zoom, c'est-à-dire pile pendant qu'on le regarde.

### LE CORRECTIF RETENU — le filet, pas le mécanisme (5 lignes)

Étendre le garde qui **existe déjà** (`main.ts:5166`, `if (previewSplits.size >=
PREVIEW_MAX)`) de « trop de parents » à « trop de rubans » : au-delà de **~128
rubans pour un trait**, prendre le trait **ENTIER** et l'ajouter à `rabattus` —
le compteur et le toast (`main.ts:5268`) existent et disent déjà exactement ça.

**Aucun chemin de repli neuf** (leçon n°58 : c'est le chemin « pris entier » que
`PREVIEW_MAX` exerce déjà). 128 est calibré sur la mesure : au-dessus de tout ce
qui a pu être produit à la main (max 103), en dessous de la première bande
coûteuse (121).

La borne dure — budgétiser `retessPreview` au ruban — n'est **pas** cinq lignes :
un aperçu se remplace atomiquement, donc bâtir sur plusieurs frames demande un
curseur de progression par parent et un second conteneur en vol. L'idiome existe
(`tiles.ts:492`), mais c'est une vraie tranche. **Au vu du facteur 10, non
recommandée maintenant.**

### Trouvaille incidente, utile à tout futur banc de zoom

**`deltaY = -40` ne zoome PAS, il PAN** : `nav.ts:100` exige `|dy| ≥ 100` entier,
ou ctrl/meta. Quatorze crans de molette ont laissé le zoom à ×1,00 exactement.

## HYPOTHÈSE À PROUVER — le lasso sélectionnerait-il RIEN sur canevas TOURNÉ ?

> Trouvée au code par la garde adverse du correctif de perf (2026-08-18),
> **hors de son périmètre** — les lignes en cause sont inchangées depuis
> longtemps. **NON PROUVÉE EMPIRIQUEMENT** : ma première sonde ad hoc a échoué
> sur son propre instrument (lasso plein écran passant sur la barre d'outils,
> mode de sélection non affirmé), et elle rougissait aussi à angle 0 — donc elle
> ne mesurait pas ce qu'elle prétendait. **Écrite ici comme hypothèse, pas
> comme constat.**

### Ce qui est VÉRIFIÉ au code

`main.ts:5010-5011` — `selectionCandidates` construit l'AABB **monde** à partir
de **deux coins opposés de l'écran** :

```ts
const [wx0, wy0] = camera.screenToWorld(x0, y0)
const [wx1, wy1] = camera.screenToWorld(x1, y1)
index.query(wx0, wy0, wx1, wy1, 0, …)
```

Sous rotation du canevas (T22), le rectangle monde obtenu de deux coins n'est
plus l'enveloppe de la bbox écran — et **au-delà de ~90° il est inversé**
(`wx1 < wx0`). Or `SpatialIndex.query` (`spatial.ts:176-186`) **ne normalise pas
min/max** et teste `tx0 > … || tx1 < …` : un rectangle inversé rendrait **zéro
candidat**.

Le chemin de RENDU résout déjà exactement ce problème avec `camera.viewQuad`
(`main.ts:2070`). **Le chemin de SÉLECTION ne l'a pas suivi.**

### Pourquoi ça compte

C'est le risque que j'avais nommé pour la garde du correctif de perf — « un
lasso qui ne coupe plus » — mais par une autre porte, et **antérieure à tous nos
diffs**. Reda a la rotation du canevas depuis la vague 6, et un lasso qui ne
sélectionne rien est le genre de défaut qu'il lit comme « l'outil est cassé ».

### Comment le prouver PROPREMENT (ce que ma sonde n'a pas fait)

1. **Garde de prémisse d'abord** : mode de sélection affirmé (`lasso`, pas
   rectangle), `obstacle()` du pilote pour vérifier que le tracé atteint bien le
   canvas et pas la barre d'outils, compte de traits affirmé.
2. **Le lasso doit SUIVRE le trait à l'écran** : après rotation, demander où le
   trait se trouve (ne pas le supposer), et l'entourer là. Sinon le banc mesure
   sa propre géométrie et accuse le code (leçon n°100).
3. **Le couple qui décide** : même document, même geste relatif au trait, à 0 rad
   puis à π/2 et π. Si la sélection tombe à 0 alors qu'elle vaut 1 à plat, c'est
   démontré.
4. **Contre-preuve** : un lasso qui rate volontairement le trait doit rendre 0
   aux DEUX angles — sinon le banc ne distingue pas « rotation cassée » de
   « lasso mal placé ».

### Si c'est confirmé

Le correctif est probablement de faire suivre au chemin de sélection ce que le
rendu fait déjà : passer par `camera.viewQuad` plutôt que par deux coins, ou
normaliser min/max dans `query`. ⚠️ Normaliser dans `query` toucherait TOUS ses
appelants — à mesurer, pas à supposer.

## BLOQUANTE OUVERTE sur `4eb26fe` — 674 traits sur-sélectionnés (2026-08-18)

> Mesurée par la garde adverse en A/B strict, trois builds, même semis (20 000
> traits), même lasso (ellipse de 300 sommets), même zoom, plafond atteint dans
> tous les cas. **À CORRIGER AVANT TOUT AUTRE COMMIT.**

### Le défaut, et c'est de moi

Sous `PREVIEW_MAX`, un trait dont la médiane est DEHORS mais dont la largeur est
mordue (`!anyIn && anyNear`) tombait au `continue` sans être ni teinté ni compté.
J'ai voulu refermer ce silence en le prenant ENTIER et en le comptant. La garde a
mesuré, et **j'ai conclu mon propre raisonnement à l'envers** :

| build | sélection | aperçus | **total touché** | toast |
|---|---|---|---|---|
| **vérité** (`PREVIEW_MAX` neutralisé) | 4856 | 116 | **4972** | — |
| **sans mon correctif** | 4908 | 64 | **4972** | « 53 traits pris entiers » |
| **`4eb26fe`, avec** | 5582 | 64 | **5646** | « **727** » |

**Sans le correctif, le plafond ne perd RIEN** (4972 = 4972) : il convertit 52
découpes partielles en 52 traits pris entiers, et il les compte. **Avec, 674
traits de plus partent dans la sélection** — des traits que la vérité ne
sélectionne pas du tout. Le compte annoncé passe de 53 à 727, ×13,7.

### Pourquoi c'est aussi gros

**`anyNear` n'est pas « près du lasso », c'est « dans sa BBOX DILATÉE ».** Il est
posé (`main.ts:5405`) dans le `else` du rejet par bbox élargie, **avant tout
`pointInPoly`**. Sur un lasso elliptique, `dehorsProches` vaut **1423** —
l'essentiel étant des traits assis dans les **coins de la bbox**, visiblement
hors de la boucle dessinée. Reda verrait des traits sélectionnés manifestement
en dehors de la forme qu'il vient de tracer, et ensuite déplaçables et
supprimables. C'est la sur-sélection la plus lisible qui soit.

Et la perte que je refermais **n'a pas eu lieu** : les 52 rabats étaient tous des
`anyIn && anyOut`, déjà teintés et comptés. Le trou (b) sous plafond est réel en
théorie, mais de taille **0 face à 674**.

Mon argument — « deux plafonds ne peuvent pas donner deux réponses opposées à la
même classe de trait » — reste juste, mais il conclut dans l'AUTRE sens : c'est
le **filet de tronçons** qui est trop généreux au cas `!anyIn`, pas le plafond de
parents qui était trop avare.

### Le correctif retenu (celui de la garde, meilleur que mes deux)

Se servir de la grille **déjà construite hors boucle** (`main.ts:5291`) :

```ts
} else if (anyNear && bord.touche(sx0 - rEcr, sy0 - rEcr, sx1 + rEcr, sy1 + rEcr)) {
```

Un seul lookup O(1) par trait. Et la bbox `sx0…sy1` est **complète et fiable dans
cette branche précisément parce que `!anyIn` empêche le `break`** de la boucle de
points. Même grandeur, même unité, même référentiel que le garde `anyBord` vingt
lignes plus bas.

### Les deux autres points de la même passe

**BLOQUANTE — `main.ts:7214` : la troisième porte rouvre le défaut du message.**
`refuses` compte désormais DEUX causes et le message en cite UNE au hasard
(« plafond 64 » pour un refus causé par 129 tronçons). **C'est mot pour mot le
défaut que je viens de fermer dans `selectByLasso` et de rouvrir dans
`appliquerBooleen`.** Correctif : `refusesParents`/`refusesTroncons`, deux
`console.warn`, une seule phrase composée — le patron écrit vingt lignes plus haut.

**Signalement — `main.ts:5642` : `toast(\`Groupe — …\`)` écrase le toast fusionné.**
Même mécanisme, et **plus facile à déclencher** que la collision qu'on vient de
fermer (un groupe dans la sélection + un seul rabat suffisent). Correctif à trois
lignes de là : sortir `etendreAuxGroupes()` avant, pousser sa phrase dans le même
tableau `causes`, faire l'unique `toast()` en dernier.

### Ce qui est mesuré SAIN, et n'a pas à être retouché

- **Le toast fusionné** : `#toast` a `max-width: none`, `white-space: normal`,
  `overflow: visible` — il ENVELOPPE, il ne tronque jamais, et sa largeur est
  plafonnée à 50 vw par son conteneur. Le message des deux causes fait 118
  caractères, 627 px, **une seule ligne** sur la machine cible.
- **L'ordre des parts** : sur semis 20 000, la cause parents tire 727 fois, la
  cause tronçons **0** (elle demande un peigne délibéré de 65 dents). Le plus
  fréquent est bien en tête.
- **Les deux rabats muets mineurs** (`5554`, `5602`) : instrumentés et rejoués
  sur 498 payants → **0 et 0**. Ils ne sont pas atteints : ce sont les cas
  dégénérés que `decoupeTransverseUtile` et `decoupeUtile` filtrent en amont.
  Les laisser ; un chiffre toujours nul dans un message est du bruit.
- **La troisième porte** : bon endroit, bonne grandeur (`e.runs` est littéralement
  le tableau passé à `beginPreviewSplit` la ligne suivante).

### Détail de forme, à corriger au passage

`nTraits(1)` donne « 1 trait **pris entiers** » (accord), et « lasso trop découpé
pour **ce trait** » reste au singulier quand le compte est pluriel.

## CORRECTION DE CHIFFRE — le facettage des O n'est PAS un point de gate

> Le commit `197e6fb` verse au dossier de gate « ×2000 : 31,8 px contre 22,9 ».
> **Ce chiffre est faux comme critère**, et c'est la garde qui a corrigé le
> sien : il mesurait la flèche de corde de la LIGNE CENTRALE, sur une corde de
> 4 600 px — quatre écrans. Une bosse qu'on ne peut pas voir entière n'est pas
> une facette.

**La grandeur qui compte est le bord d'encre RENDU, en pixels.** Mesuré sur un O
de corps 200, cadré puis zoomé vers un point de sa courbe, résidu après retrait
de l'arc (ajustement degré 4, donc la vraie courbure est ôtée) :

| zoom | courant | HEAD |
|---|---|---|
| ×100 | **1,29 px** crête-à-crête · RMS 0,268 | 0,57 px · RMS 0,115 |
| ×500 | **1,80 px** · RMS 0,331 | 0,55 px · RMS 0,119 |
| ×2000 | canvas **100 % encre** — aucun contour à l'écran, les deux révisions **pixel-identiques** (différence max : 0 niveau) | idem |

**Et ça SATURE** : ×5 de zoom entre les deux paliers pour 1,29 → 1,80, pas
1,29 → 6,4. Raison, et c'est ce que la flèche de corde ne pouvait pas dire — **le
bord du RUBAN n'est pas le polygone de la ligne centrale** : les disques de joint
sont re-subdivisés avec `detail` (`segmentsFor(maxR, detail)`), donc le LOD
travaille toujours sur le contour. Seule la médiane est figée.

**VERDICT : cosmétique, ce n'est PAS un point de gate.** Baisser `TOL_DESSIN`
pour le texte coûterait des points sur tous les contours courbes (un O est déjà
à 193 sommets) pour racheter 1,2 px sur un bord visible seulement entre ×100 et
×500. **Accepter.**

Si la ligne doit rester au dossier, c'est avec CES chiffres : « 1,3 à 1,8 px de
bombement résiduel du bord entre ×100 et ×500, contre 0,6 avant, rien de visible
au-delà » — sinon on demande à Reda de chercher un défaut qui n'est pas là.

## PASSE DE COMPLÉTUDE (2026-08-18) — trois défauts CERTAINS avant le gate

> Question posée à la garde après les trois correctifs : non pas « est-ce que ça
> marche » — six bancs verts y répondent — mais **« qu'est-ce qui va sauter au
> visage de Reda que nous ne regardons pas ? »**. Carte des appelants dérivée
> par grep, pas de mémoire (leçon n°94).

### ① LA LAME ET LES CISEAUX N'ONT AUCUN DES DEUX FILETS — le point le plus faible

`TRONCONS_MAX` et `PREVIEW_MAX` bornent `selectByLasso` et `appliquerBooleen`.
`couperAuxCiseaux` (`main.ts:5858`) et la lame (`:6231`) n'ont que
`pieces.length < 2` et `morceauxUtiles` — un garde d'**ARC**, jamais un plafond
de **COMPTE**.

**Et la lame est pire que ce qu'on vient de borner** : elle ne fait pas
d'aperçu, elle **MUTE dans le `pointerup`** — N `splitStroke` synchrones,
N meshes, N `markDirty`, N entrées d'undo, **sans budget ni frame de
rattrapage**. La mesure du filet (201 tronçons → 38-45 frames sur 63, jusqu'à
92 ms) portait sur un chemin qui, lui, s'étale sur des frames. Une lame en
peigne sur une zone dense n'a rien pour s'étaler.

**C'est le seul des trois défauts qui casse la RÈGLE N°1** — ② produit une image
fausse (réparable, il refera l'export), ③ efface le mauvais trait (⌘Z existe),
① **gèle l'app pendant un geste destructeur**, et le gel est ce qui a tué la v1.

Trois raisons de le traiter en tête :
- **l'asymétrie DATE DE CETTE NUIT** : c'est le seul chemin de découpe sans
  plafond alors que les deux autres viennent d'en recevoir un ;
- **il mute sans aperçu**, donc il n'existe aucun « repli trait pris entier » à
  lui offrir — le filet est à CONCEVOIR, pas à recopier ;
- **il hérite silencieusement** du correctif des quatre coins par
  `selectionCandidates` (son second appelant), donc son comportement sous
  rotation a changé cette nuit **sans qu'un seul cas ne le joue**.

**Correctif recommandé** : un plafond de morceaux sur la lame et les Ciseaux,
avec le même repli ANNONCÉ que le lasso — « trait laissé intact — lame trop
découpée pour ce trait ».

### ② LA TEINTE D'APERÇU EST INEFFAÇABLE POUR LA CAPTURE — un export sort en BLEU

`buildPreviewHost` (`main.ts:8379`) pose `selectionTint(s.color)`
**inconditionnellement**, sans jamais lire `selFill` — là où `tintSelected` fait
`selFill ? selectionTint(…) : null`. Donc `teinteSelectionCapture(false)`
(`:14005`) **ne peut pas** la retirer : elle pose `selFill = false` puis
`repeindreSelection()`, qui force `v.zoom = 0`, donc `retessPreview` reconstruit
l'aperçu… **par `buildPreviewHost`, qui re-teinte**. Le drain d'export lui donne
bien ses tours (`:14104`), donc la reconstruction a lieu — teintée.

**Et son garde sort trop tôt sur le cas ORDINAIRE** : `if (!selFill ||
selected.size === 0) return`. Or `beginPreviewSplit` ne touche JAMAIS `selected`
— un lasso qui **TRAVERSE** des traits sans en enfermer aucun donne
`selected.size === 0` et `pendingSplits.size = N`.

**Un export PNG/JPEG pris avec un aperçu armé sort avec les morceaux en BLEU.**
Effet de bord visible à l'écran aussi : les aperçus restent teintés même quand
Reda a éteint « Remplissage ». Famille L du corpus (32 cas, 24 hauts) : **jamais
jouée**.

### ③ LA GOMME COMPARE DES `id` LÀ OÙ TOUT LE RESTE COMPARE DES `order`

`eraseAt` (`main.ts:4303`), branche mono-calque : `if (id > top && …)`. Le
commentaire de `pileSousPointe` le relève, celui d'`eraseAt` dit qu'il est
« seulement évité » sur le chemin multi-calques et **« PAS corrigé ici »**.

Or moteur-ordre a découplé les deux, et **les morceaux d'une découpe partagent
l'`order` du parent avec des `id` NEUFS**. La campagne vient de rendre la
découpe réellement utilisable (T3 en biais, booléens) : la population de morceaux
dans le document de Reda va exploser, et la gomme pèlera un morceau récent d'un
VIEUX trait avant le trait qui est réellement au-dessus.

**Le défaut n'a pas bougé ; c'est sa PROBABILITÉ D'ÊTRE RENCONTRÉ qui a changé
cette nuit.**

### ④ et ⑤ — deux paris, non mesurés

**④ Ce qui survit à un aperçu armé.** `materializeSelection()` a 8 appelants
(verrou, rotation, retournement, transform…) — **aucun n'est un export, une
sauvegarde, une bascule de galerie ni un rejeu**. `pendingSplits` est un état de
geste qui survit à tout ce qui ne le nomme pas, et le snapshot de persistance
écrit **le PARENT ENTIER** : écran ≠ disque, sans qu'un mot le dise. À jouer :
⌘S, bascule de document, rejeu, undo — avec un aperçu armé. Famille M (28 cas,
23 hauts), zéro banc.

**⑤ Les familles O et Q** — 60 cas dont 46 maladroits, zéro banc. Les six bancs
jouent tous des gestes NOMINAUX à un seul pointeur, alors que tous les correctifs
de cette nuit vivent dans des machines à états de geste (`finQuickShape` sur
trois sorties, `gesturePointer`, `lassoActive`, `cutActive`, `previewSplits`) —
et le commentaire de `beginPreviewSplit` dit lui-même que la leçon n°49 « a déjà
mordu trois fois » sur ce mécanisme. Geste-type à jouer : **lasso à cheval armé →
second doigt → `abortGestures`**.

### CE QUI EST MESURÉ SAIN, et qu'il ne faut pas re-chercher

- **La classe « deux coins » est FERMÉE.** Tous les rectangles écran→monde du
  dépôt ont été balayés : il n'en reste que deux, celui qu'on a corrigé et
  `main.ts:14902-14905`, déjà à quatre coins avec sa sur-capture nommée.
  `viewWorldBounds` gère l'angle par projection des demi-axes, et les six autres
  `index.query` sont des **cercles** (`wx ± r`), invariants par rotation.
- **`exactCenterline` va bien au SVG *et* au PDF** — `sourceVectorielle` les
  alimente par le même chemin. Pas de trou.
- **Les 11 appelants de `tessellateStroke`** reçoivent `s.brush` par spread : le
  drapeau passe partout.
- **`quickShapeArme` : RAS.** Un seul appelant, `finQuickShape` sur les trois
  sorties, tous les lecteurs de `shapeState`/`quickShaped` sont intra-geste, et
  l'ordre `endStroke` → `finQuickShape` est délibéré.

### Doctrine retenue pour le gate

**Un défaut nommé d'avance ne coûte pas la confiance de Reda — c'est celui qu'on
lui laisse découvrir qui la coûte.** ① se durcit avant qu'il ouvre l'app ; ② et
③ lui sont dits comme réserves nommées, avec leur mécanisme.

## LA LAME MESURÉE (2026-08-18) — la tranche « plafond de morceaux » est ANNULÉE

> Mesuré par la garde sur arbre jetable, après la passe de complétude qui
> classait la lame « point le plus faible ». **Le résultat annule la tranche
> que j'allais dépenser** — et trouve le vrai défaut ailleurs.

### Le compte de morceaux N'EST PAS l'axe du coût

```
peigne sur UN trait, épaisseur 2 :  320 dents → 642 morceaux
                                     0 ms de tâche longue
                                     0 frame > 33 ms sur 3 941
```

Et les deux lignes qui tranchent seules, à document égal :

| geste | morceaux | scan | tâche |
|---|---|---|---|
| lame 1000 px | **123** | 55,9 ms | 65 ms |
| **RATURE** (12 allers-retours) | **962** | 61,6 ms | 71 ms |

**962 morceaux coûtent 61,6 ms, 123 en coûtent 55,9.** Un plafond de morceaux
aurait borné l'axe GRATUIT et laissé l'axe coûteux intact.

**Pourquoi la lame est déjà bornée, et par quoi** : `morceauxUtiles` exige
`arc > rayon du bout coupé`, donc **au plus L/r morceaux par parent** — 82 pour
un trait épais, 642 pour un fin, et au-delà **la coupe entière est refusée**.
Ce n'est pas un plafond constant, c'est le rapport d'aspect du trait. Et il n'y
a **pas de falaise dessus** : le coût est plat.

### LE VRAI DÉFAUT — la discrimination, non corrigée sur la lame

| lame | candidats | payants | scan |
|---|---|---|---|
| 100 px | 69 | 67 | 6,7 ms |
| 500 px | 1 522 | 1 510 | 25,0 ms |
| 1000 px | 5 487 | 5 474 | 55,9 ms |
| RATURE | 2 210 | 2 199 | 61,6 ms |

**`payants / candidats` = 97 à 99 % dans TOUS les cas.** C'est mot pour mot la
discrimination de 96,8 % corrigée sur le lasso avec `grilleAretes` (`6ddfe32`)
— **et laissée ouverte sur la lame le même jour.** Leçon n°105 en flagrant
délit, par son propre auteur.

Le seuil de 33 ms est franchi vers **3 000 candidats** ; pas de genou, une
droite, ~10 µs par candidat.

**Le correctif est une RECOPIE de travail déjà mesuré**, et il s'applique MIEUX
ici qu'au lasso : la lame ne coupe QUE là où elle croise, donc « la lame
passe-t-elle près de ce trait » n'est pas seulement nécessaire, c'est quasi
exact. Attendu par extrapolation : 97-99 % → quelques %, 56 ms → ~2 ms.

### Gravité : atteignable à la main, mais un à-coup, pas un gel

La **RATURE** — le gribouillis d'annulation — est le pire geste plausible :
71 ms de tâche, 82 ms de pire frame, 962 morceaux, 448 parents, document
20 000 → 20 514 **en un geste**.

À comparer à ce qui a justifié `TRONCONS_MAX` : 201 tronçons donnaient 38 à 45
frames sur 63 et **49 frames CONSÉCUTIVES** au zoom. Ici c'est **UNE tâche de
71 ms, une fois, au relâché** — un ordre de grandeur en dessous, et sans traîne.

### DEUX RÉSULTATS NÉGATIFS, à ne pas re-chercher

- **La rotation MARCHE.** `lame 1000 px @ 0° → 123 morceaux / 58 traits` ;
  `@ 90° → 123 morceaux / 60 traits`. La contre-preuve « à 90° la lame ne coupe
  plus rien » (le défaut du lasso) **TOMBE**. L'héritage des quatre coins est le
  bon. **La question ouverte par la passe de complétude est fermée.**
- **Les Ciseaux n'ont AUCUNE exposition**, répondu par la structure :
  `couperAuxCiseaux` prend un POINT, pas une ligne — `pileSousPointe` rend UN
  trait, coupé en EXACTEMENT deux morceaux, sur une requête circulaire.
  Un tap = un trait = 2 morceaux, borné par construction.

### Piège d'instrument confirmé une seconde fois

**La lame ne lit pas `getCoalescedEvents`** (`main.ts:11641` pousse l'événement
porteur brut). Les deux seuls lecteurs du dépôt sont le dessin (`:11748`) et le
Brush Studio. Les peignes CDP dépassent donc n'importe quelle main — jusqu'à
**15 365 sommets de lame** — et n'ont quand même pas su faire coûter les
morceaux.

### NON MESURÉ, dit et non compté comme sain

La rafale d'écriture IndexedDB des 514 traits neufs (autosave débouncé à 800 ms,
hors de la fenêtre de mesure) et le coût de l'undo d'une entrée `split` à 448
groupes. Hors chemin chaud par construction, mais **non vus**.

## UNE QUATRIÈME LECTURE DE « QUI EST DESSUS » — le clic vise le trait CACHÉ

> Trouvé par la garde du correctif de la gomme, **hors de son diff**. Même
> classe de défaut, un cran plus haut : plusieurs lectures d'une même notion
> qui divergent.

`main.ts:5808` — `pileSousPointe` trie `b.order - a.order || b.id - a.id` et
**ignore `stack.orderIndex(layerId)`**. Or sa portée `inSelectionGroup`
(`layers.ts:362`) couvre le Primary **ET** les Secondary, et `order` est un
compteur **GLOBAL** (`nextOrder`, `main.ts:11949`), pas par calque.

**Le scénario** : Secondary armé sur un calque du BAS ; on y trace un trait
après ceux du calque du haut. Il a le plus grand `order` et s'affiche pourtant
**DESSOUS**.

- `selectAt` (`:5838`, `pile[0]`) et `couperAuxCiseaux` (`:5925`, `pile[0]`)
  désignent alors le trait **visuellement CACHÉ** ;
- `eraseAt` multi-calques (`:4361`, rang de calque D'ABORD) désigne celui du
  **dessus**.

**Deux vérités de visée entre la gomme et le clic/les ciseaux** — exactement le
défaut que le correctif de la gomme vient de fermer côté mono-calque.

**Corollaire de rédaction** : le commentaire de `main.ts:4343` dit « la même
clef d'empilement que `selectAt` ». Vrai en mono-calque ; **en multi c'est
`eraseAt` qui a raison et `selectAt` qui diverge.** À corriger avec le
correctif, pas avant.

**Correctif suggéré, hors chemin chaud** : trier `pileSousPointe` sur
`stack.orderIndex(a.layerId)` d'abord, puis `order`, puis `id`. Le tri a lieu
au relâché, sur une poignée de candidats — aucun coût chaud.

**Ce qui est vérifié SAIN au passage** : `strokeHitAt` n'a que **trois** sites
d'appel dans tout `main.ts` (`eraseAt` mono, `eraseAt` multi, `pileSousPointe`)
et les trois portent la même clef `order desc → id desc`. La divergence est
donc uniquement sur le RANG DE CALQUE, pas sur la clef elle-même.

## UN VERROU QUI NE VERROUILLE PAS — la gomme efface un trait verrouillé

> Trouvé par la garde du correctif de visée, **hors de son diff**. Ce n'est plus
> une divergence de CLEF (les quatre sont réalignées) mais une divergence de
> **PORTÉE**.

`pileSousPointe` écarte `estVerrouille(s)` — le verrou **PAR TRAIT** de la T15.
`eraseAt` ne teste que le verrou de **CALQUE** (via `porteeGomme`, `main.ts:4169`,
et `layerId !== activeId` en mono).

**Conséquence** : un trait individuellement verrouillé, sur un calque
déverrouillé, est intouchable au clic et aux Ciseaux — **et la gomme au trait
l'emporte quand même.**

Et le commentaire de `pileSousPointe` affirme qu'un trait verrouillé est « hors
d'atteinte de toute désignation ». **C'est faux**, et c'est le genre de phrase
qui fabrique la prochaine erreur.

**Un verrou qui ne verrouille pas est pire que pas de verrou** : Reda verrouille
un trait précisément pour pouvoir gommer autour sans l'atteindre.

À trancher avec lui plutôt qu'unilatéralement — la question n'est pas
« corriger ou non » mais **quelle est la portée VOULUE du verrou par trait** :
- s'il protège de toute modification, `eraseAt` doit tester `estVerrouille` dans
  ses deux branches ;
- s'il ne protège que de la SÉLECTION (déplacement, transformation), alors c'est
  le commentaire de `pileSousPointe` qui doit être corrigé, pas le code.

Le premier sens est celui de Procreate et celui que le commentaire annonce.

## CONSTAT N°21 DE REDA (2026-08-18) — « au lasso, ça ne respecte pas le lasso »

> Signalé avec deux captures : un petit morceau pris au lasso ressort en
> **capsule à bouts ronds** qui DÉBORDE du tracé pointillé du lasso. Formulé
> par lui : « la partie sélectionnée perd ses propriétés posées, après la
> sélection elle se déforme ».

### Reproduit, et mesuré au pixel

Trait épais (Pinceau, 75 % de la taille max) avec profil de pression en fuseau,
lasso oblique de 4 sommets à mi-longueur, morceau déplacé de (260, 200) px puis
désélectionné. Comparaison entre **l'encre que le lasso enfermait** (encre du
trait AVANT tout lasso ∩ polygone du lasso) et **l'encre arrivée à destination**
(translatée du même vecteur) :

| grandeur | valeur |
|---|---|
| encre enfermée par le lasso | 6 269 px |
| encre réellement emportée | 6 706 px |
| **encre EN TROP** | **+481 px = +7,7 % de surface** |
| encre manquante | 44 px = 0,7 % |
| reste sur place mangé par la coupe | 64 px = 0,5 % |

Le surplus n'est pas diffus : il est **entièrement dans deux croissants**, un à
chaque bout — les embouts ronds que la coupe aurait dû trancher. Le morceau
pris n'est donc **pas le complément du trou qu'il laisse** : le trou est coupé
à plat, le morceau est arrondi.

### L'A/B qui désigne le chemin fautif

Même trait horizontal épais, même geste de déplacement, seule la GÉOMÉTRIE du
lasso change :

| lasso | `decoupeEnAttente()` | bouts du morceau pris |
|---|---|---|
| perpendiculaire au trait | `transverse: false` (longitudinal) | **coupes droites** ✅ |
| **en biais** | `transverse: true` (T3) | **arrondis, débordants** ❌ |

C'est donc le chemin TRANSVERSE — la tranche qui existe précisément pour que
le lasso soit respecté à la lettre — qui perd le tranchage net.

### La cause, vérifiée au code puis à la sonde

`tessellateStroke` (bloc « TRANCHAGE NET (T20, `netCut`) ») prend la normale de
son plan sur **la direction du premier/dernier segment BRUT du morceau**. Sur un
run longitudinal ce segment suit la ligne centrale : le plan tombe juste. Sur un
ruban transverse, le premier point est le point de frontière bissecté, **décalé
latéralement** de `fmid·fr` : le premier segment part en biais.

Sonde sur un trait HORIZONTAL (axe attendu ≈ 0°) :

| morceau | `capStart` / `capEnd` | premier segment | dernier segment | axe |
|---|---|---|---|---|
| reste gauche | true / false | 0° | **−65°** | −6° |
| **pris** | false / false | **−64°** | **−64°** | −11° |
| reste droit | false / true | **−65°** | 0° | −5° |

Le plan est tourné de ~64°, il ne fait plus face à l'embout, `clampS`/`clampE`
ne rabattent presque rien, et les disques des sub-points suivants reforment un
bout rond : **c'est la leçon n°65 qui revient par une porte que personne n'avait
fermée**. Le modèle, lui, est JUSTE — les trois morceaux portent bien
`capStart`/`capEnd` à faux sur leurs bouts coupés. Le défaut est entièrement au
RENDU du plan.

### Correctif retenu

Faire **voyager le plan de coupe avec le morceau** plutôt que de le deviner
depuis sa géométrie : `cutStartDir`/`cutEndDir` en options de brosse (géométrie
du morceau, donc persistées), renseignées par `rubansDepuisSections` avec la
TANGENTE DU PARENT au point de frontière. L'invariant « les deux côtés d'une
même coupure sont tranchés par le MÊME plan » devient gratuit et par
construction : le ruban intérieur et son complément naissent au même point de
frontière, sur le même segment, donc reçoivent la même tangente.

⚠️ Point mineur non traité, consigné : `applyXformToStroke` réécrit les points
d'un morceau — une direction stockée doit subir la même rotation/miroir, sinon
tourner un morceau coupé rouvre le défaut en silence.

### RÉSULTAT NÉGATIF ACQUIS — subdiviser la ligne centrale n'y fait RIEN

Le correctif du plan fait tomber le débord de **22,71 % à 15,04 %** (banc
`banc:coupe-biais`, A/B rejoué dans deux worktrees séparés). Le résidu a été
attribué par lecture à « les sections franchissent le bord oblique en un seul
pas ». **Mesuré, l'hypothèse est FAUSSE** — et dans le sens contraire à
l'intuition.

Prototype jetable : densification de `bakeRadius` par interpolation linéaire des
triplets (x, y, rayon) avant la passe transverse, facteur `K` piloté depuis la
page. Trait horizontal épais, pression constante, lasso oblique à 4 sommets,
glissement d'un décalage ENTIER, caméra au repos.

| subdivision | encre en trop | encre manquante |
|---|---|---|
| K = 1 (aucune) | 311 px = **4,33 %** | 0,26 % |
| K = 4 | 470 px = **6,55 %** | 0 % |
| K = 12 | 496 px = **6,91 %** | 0 % |

Subdiviser **AGGRAVE** le débord et fait tomber le manquant à zéro : plus de
points = plus de disques = plus de couverture. Le résidu n'est donc pas une
affaire de résolution, c'est la **forme même des primitives** — un disque centré
sur la ligne offsettée déborde toujours d'une corde oblique, et les quads ne sont
jamais rabattus (`tessellate.ts` — invariant INVERSÉ depuis, 2026-08-19 :
leçon n°69).

⚠️ **NE PAS RE-CHERCHER LA SUBDIVISION.** En revanche la conclusion « il faut
l'option E » était PRÉMATURÉE, et la suite l'a corrigée — voir l'ÉCHELLE
ci-dessous : deux marches bien moins chères la précèdent.

> Piège de mesure rencontré et consigné : la première passe annonçait **92,88 %**
> de débord. La fenêtre d'arrivée descendait sur la **barre d'outils du bas**,
> sombre, donc comptée comme de l'encre. Une fenêtre de mesure se borne sur ce
> qu'elle prétend voir, pas sur ce qui tient à l'écran.


### L'ÉCHELLE MESURÉE — trois marches, sur la géométrie de la capture de Reda

Trait en diagonale, lasso oblique à 4 sommets, morceau déplacé d'un décalage
ENTIER, caméra au repos. Même document, même geste, seule change l'origine du
plan de coupe.

| plan de coupe | encre en trop | encre manquante |
|---|---|---|
| aucun (état d'avant) | 481 px = **7,67 %** | 0,70 % |
| **tangente du parent** (le correctif livré) | 448 px = **7,15 %** | 0,70 % |
| **arête du LASSO** (prototype mesuré) | 288 px = **4,59 %** | 0,69 % |

Deux enseignements, tous deux à l'image plutôt qu'au chiffre :

1. **La tangente du parent est le mauvais plan** — elle tranche PERPENDICULAIREMENT
   au trait alors que le lasso coupe EN BIAIS, et le quartier au-delà de l'arête
   survit. Le correctif livré ne vaut donc pleinement que sur les lassos très
   inclinés (22,71 → 15,04 % au banc) et presque rien aux angles courants
   (7,67 → 7,15 %). **C'est la PLOMBERIE qui compte** : elle fait voyager un plan
   avec le morceau, quel que soit celui qui le calcule.
2. **Le résidu change de NATURE** avec le bon plan : le croissant devient un
   **peigne** le long de la coupe — la signature des QUADS, qui ne sont jamais
   rabattus (`tessellate.ts`, leçon n°69), là où seuls les DISQUES le sont. La
   troisième marche est donc bornée et nommée : **rabattre aussi les quads au
   même plan**, et non l'option E.

### MARCHE 3, CONÇUE ET CHIFFRÉE — rabattre les QUADS (et le disque qui va avec)

Question posée à une garde en LECTURE DE CODE, pour ne pas lancer un
implémenteur sur une intuition. Réponse en deux temps, les deux utiles.

**1. Le peigne est bien la signature des quads.** Tout le rabattement vit dans
`if (anyClamp)` À L'INTÉRIEUR du fan de disque (`tessellate.ts:1179-1241`) ; les
quatre sommets de quad (`tessellate.ts:1312-1323`) sont écrits **sans une seule
lecture** de `cutSOn`/`cutEOn`/`clampS`/`clampE`. Ce qui dépasse, exactement : un
coin de quad passe derrière le plan de `r_i·sin θ − h_i`, où θ est l'angle entre
la normale du plan et la direction du segment local. Au premier sub-point
`h = eps`, donc **le pire cas est `r·sin θ`, INDÉPENDANT du pas de sub-point** —
le pas ne fixe que la PÉRIODE de la dentelure, pas sa profondeur.

Mesuré en séparant les triangles de disque de ceux de quad, ruban droit r = 20 :

| θ | aire derrière le plan | dont quad SEUL | profondeur | `r·sin θ` |
|---|---|---|---|---|
| 45° | 208 px² | **183** | 14,0 | 14,14 |
| 64° | 420 px² | **379** | 17,8 | 17,98 |
| 81° | 1 273 px² | **1 176** | 19,6 | 19,75 |

**88 à 92 % du résidu n'est touché QUE par des quads**, et la loi de profondeur
est confirmée aux trois angles. Réserve honnête de la garde : mesuré sur un ruban
DROIT, où l'enveloppe est un coin lisse — la dentelure demande en plus la
variation de `r_i` et de l'offset d'un sub-point à l'autre.

**2. « Les quads ne sont jamais rabattus » était une DÉCISION — dont la prémisse
vient de mourir.** Son commentaire dit : « le premier sub-point EST le point de
coupure, donc un quad ne peut pas déborder à cause de la coupe ». C'était
**tautologique** tant que la normale du plan était DÉRIVÉE du premier segment
(`tessellate.ts:1056-1057`) : l'arête du premier quad était littéralement DANS le
plan, donc θ = 0. `fb35589` découple les deux — c'est tout son objet — donc θ vaut
64° et la prémisse tombe avec. **Ce qu'on voit n'est pas un défaut neuf : c'est
l'hypothèse d'une ancienne décision devenue fausse.**

Ce que la décision protégeait reste ENTIER, et c'est un AUTRE régime : le retour
du ruban par courbure, LOIN de la coupure, contre un plan infini — la famille des
443 px. Rabattre les quads avec une fenêtre restreinte au VOISINAGE de la coupe
n'y touche pas ; sans fenêtre, ça la casse.

**Le piège, à traiter dans le même diff** : `skipDisk` (`tessellate.ts:1170-1171`)
repose sur la MÊME hypothèse θ = 0 (« le ruban s'arrête sur la corde du plan »).
Faux dès que le plan est oblique : ce disque sauté est précisément ce qui remplit
le coin entre le quad clippé et le plan. Le budget de sommets l'alloue déjà, donc
**le réémettre est gratuit — et faire l'un sans l'autre remplace une dent par une
encoche.**

Coût : un clip par demi-plan donne au plus 5 sommets, mais le cas DOMINANT près
d'une coupe oblique (les deux coins du même côté derrière) reste un quad. Seul le
quad de transition demande le 5ᵉ : une ligne de budget à corriger
(`tessellate.ts:960`). Et le chevauchement voulu de `eps` survit, le plan étant
déjà reculé de `eps`.

⚠️ Le liseré de 8 px cité dans le même commentaire n'argumente PAS contre :
il porte sur la MÉTHODE (projeter rentre le bord, glisser le long du cercle ne le
rentre pas). L'analogue pour un quad est de glisser les coins le long des ARÊTES
DU QUAD — c'est-à-dire un vrai clip polygonal.

### L'ORDRE S'INVERSE — la marche 3 est un PRÉALABLE, pas une suite

La marche 2 (le plan de coupe = l'arête du lasso) a été écrite, mesurée à
**10,00 %** de débord contre 15,04 % — chiffre reproduit par moi depuis une base
propre, exactement égal à la prévision que le banc portait d'avance pour ce plan.
Elle est néanmoins **REFUSÉE**, sur verdict de garde adverse, et pour trois
raisons dont aucune n'est un réglage.

1. **L'invariant « les deux côtés d'une même coupure reçoivent le même plan » est
   FAUX PAR CONSTRUCTION.** Mesuré `false` **14 fois sur 14**, jusqu'à **80°**
   d'écart. La raison est structurelle et elle est belle : sur une coupe OBLIQUE,
   les deux côtés ne naissent pas au même point du tracé (relevé : le reste finit
   à x = 216,8, le pris commence à x = 183,2) — c'est la définition d'une coupe
   oblique. Une mémoïsation PAR POINT ne peut donc garantir l'égalité que dans le
   cas PERPENDICULAIRE, celui où l'ancienne tangente était déjà d'accord. La
   preuve « les deux branches reçoivent la même RÉFÉRENCE de tableau » est vraie
   et ne prouve pas ce qu'elle prétend.
2. **Régression sur un geste ordinaire** : une tranche étroite dans un gros trait
   fait recevoir au reste un plan à **100° d'erreur** (−50° au lieu de +50°), là
   où `fb35589` n'en fait que 50. Bascule localisée au pixel (W = 140 faux,
   W = 144 juste, r = 60).
3. **Elle AGGRAVE les quatre bloquants connus, aucun atténué** — et en réveille un
   cinquième : c'est elle, et non `fb35589`, qui rend l'angle θ **grand par
   conception**. Or la dent d'un quad non rabattu vaut `r·sin θ`. **Donner le bon
   plan sans rabattre les quads, c'est agrandir la dent qu'on voulait supprimer.**

**Conséquence sur l'ordre, et c'est la leçon de la journée** : marche 1 (le plan
voyage) → **marche 3 (rabattre les quads + réémettre le disque de `skipDisk`)** →
marche 2 (le plan devient l'arête). La marche 2 n'est pas mauvaise : elle est
PRÉMATURÉE. Son bénéfice est réel et mesuré, et il ne peut être encaissé qu'une
fois les quads rabattus.

**Ce qui survit de la marche 2 et ne sera pas réécrit** : `tessellate.ts` touché
en commentaires SEULS (0 ligne exécutable, vérifié mécaniquement) ; son coût
confirmé indépendamment à **+0,05 à +0,11 ms/trait** de 301 à 8 001 sommets, sans
aucun cas quadratique — même sur bbox dégénérée ou polygone-étoile.

**Deux seuils sans mesure, à ne pas laisser passer** : `PLAN_COS_MIN = 1/√5` —
exact sur bord DROIT (0,03 px jusqu'à 63,4°), mais sur bord COURBE (Rc = 80,
r = 20) l'erreur va de 4,8 px à **26,9 px au seuil**, plus d'une demi-largeur ; et
aucun banc ne le touche (le cas nommé « 81° » du banc vaut **9,5°** dans la
convention du seuil). Un second seuil de la même famille (`PLAN_LAISSE`) est
apparu en cours de route : à sourcer ou à retirer.

> Piège de méthode consigné : les chiffres de la marche 2 ont d'abord été produits
> depuis un état du dépôt qui n'existait plus (patch non appliqué, stash consommé).
> **Une mesure doit être rejouable depuis un commit nommé** — c'est la garde qui
> l'a relevé, et j'ai dû tout rejouer depuis `7b0007a` + patch pour le confirmer.

## RÉGIME DE TRAVAIL — décision de Reda (2026-08-18, en cours de chantier)

Question posée après une demi-journée où son symptôme visible n'avait pas bougé
alors que neuf défauts avaient été trouvés : **continuer à fond de cale, ou foncer
sur le visible ?** Il a tranché pour un troisième régime, qui n'était pas dans sa
question :

> **Garde adverse BLOQUANTE conservée · réserves PARQUÉES.**

Ce qui change, et ce qui ne change pas :
- **ne change PAS** — la relecture adverse reste bloquante avant chaque commit,
  les bancs sont rejoués par la boucle elle-même, les mesures restent
  reproductibles depuis un commit nommé. C'est ce filet qui a attrapé **cinq
  défauts DANS mes propres correctifs**, dont deux qui détruisaient de l'encre ;
- **change** — quand une garde soulève un point qui **n'est PAS une régression**,
  il est écrit au dossier **avec son chiffre** et le chantier avance. Trois fois
  dans la journée, un tel point a été poursuivi jusqu'à sa mesure : c'est ce qui a
  coûté le temps, pas l'écriture du code.

Critère d'arrêt, pour que « parquer » ne devienne pas « ignorer » : un point se
poursuit s'il est **une régression contre le commit précédent**, s'il **détruit de
l'encre**, ou s'il rend **fausse une phrase écrite dans le code**. Tout le reste
est parqué avec sa mesure.

### NEUF POINTS PARQUÉS (garde n°5, 2026-08-18) — avec leur chiffre, sans mesure de plus

Régime « réserves parquées » appliqué : aucun de ces points n'est une régression
non traitée, ils sont écrits pour ne pas être redécouverts.

1. **La marche vaut 2 538 px² (22,6 %)** sur un crochet terminal pris au
   demi-plan — même défaut que la « marche » de 193,8 px², autre géométrie, **autre
   ordre de grandeur**. C'est la condition « le bout d'en face est-il une coupure »
   qui ouvre ce trou, et 2 538 px² c'est **cinq fois** le défaut de recoupe (523)
   qu'elle servait à fermer.
2. **Ruban transverse ÉTROIT sur brosse ÉPAISSE** : jusqu'à **100 % du trim perdu**
   (r=90 / bande 30-35 px → 7,5 px² contre 7 610). À RE-MESURER maintenant que les
   quads sont rabattus.
3. **Morceau court coupé aux DEUX bouts** : l'encre gardée hors des deux plans
   passe de 180 à **10 702 px² à r=60 (×59)** — les deux bouts redeviennent RONDS,
   c'est-à-dire l'arrondi de coupure que `netCut` existe pour supprimer.
4. **Le bout PLAT** : l'implication écrite (« un embout plat porte un plan ») est
   FAUSSE au code — `capEnd === false` veut dire COUPÉ, pas plat ; `tip === 'flat'`
   est un drapeau ORTHOGONAL. La conclusion tenait par deux garde-fous réels
   (`netCut: alpha >= 1`, et les quads jamais rabattus — invariant depuis
   INVERSÉ, 2026-08-19) — **le second vient de
   tomber**. Traits OPAQUES à embout plat qui existent déjà : le remplissage
   (`main.ts:11328`) et toute brosse en « Rectangulaire » (`brushstudio.ts:1583`).
5. `const bout = arcTotal - r` est hissé au-dessus du court-circuit : le trait en
   cours l'évalue une fois par sub-point, alors que le commentaire dit qu'il
   « n'évalue rien de tout ceci ». **Coût mesuré 0,26 ms/trait sur 900 points,
   indiscernable sous le bruit — la PHRASE est à corriger, pas le code.**
6. `TEMOIN_MARGE = 20` contre un témoin de 25,5 : la marge laisse passer plus du
   double de ce qu'elle prétend encadrer.
7. Le **cas 10 est INERTE** vis-à-vis du changement qu'il est censé mesurer : le
   manque est identique (18 px, 1,05 %) sous les trois fenêtres, et c'est le manque
   qu'il asserte.
8. Le **+2 px du cas 1 nominal** reste à établir comme GIGUE : sur la géométrie
   exacte, `arcTotal = 4,63 r` et la borne serait inerte d'un facteur 2. À prouver
   par deux passes du même build, **pas à expliquer**.
9. L'empreinte `7b7ddea7b997` que j'avais donnée aux gardes est le `shasum` du
   TEXTE de `git diff -- src/`, **pas un blob git** — elle n'est reproductible par
   aucun outil git. Donner désormais un blob ou un commit, jamais un hash de diff.

## RÉSERVES PARQUÉES — la tranche « la coupe tranche juste » (fenêtre + quads)

Régime du 2026-08-18 : un point se poursuit s'il est une RÉGRESSION contre le
commit précédent, s'il DÉTRUIT DE L'ENCRE, ou s'il rend FAUSSE une phrase écrite
dans le code. Tout le reste est parqué ici avec son chiffre. Chiffres relevés par
la garde 5 sauf mention ; ceux marqués **(refait)** ont été re-mesurés sur le
build final, les quads rabattus étant postérieurs à son audit.

1. **La MARCHE du morceau court et COUDÉ** — le plan de la coupure rabote
   l'embout du bout d'en face. Sur un crochet terminal (queue de « J », accent),
   la règle CONDITIONNÉE laissait perdre 22,6 % du disque d'embout, 2 538 px² à
   r = 60. ⚠️ CES DEUX CHIFFRES SONT HÉRITÉS ET NON REPRODUITS : rejouée en
   sabotage sur la géométrie du cas 11, la règle conditionnée à rayon local rend
   1,7 % / 0,6 % — les valeurs saines ; et 22,6 % de 9 160 px² font 2 070, pas
   2 538. Ils viennent d'une géométrie non retrouvée. **FERMÉ (refait)** par le plancher + le rayon du bout d'en face :
   1,7 % à r = 20 et 0,6 % à r = 60 — désormais gardé par `banc:plans-coupe`
   cas 11. Résidu non nul, imprimé à chaque exécution.
2. **Ruban transverse ÉTROIT sur brosse ÉPAISSE** — la borne fondée sur le rayon
   LOCAL rendait le plan inerte (r = 90, bande 30-35 px : 7,5 px² de trim contre
   7 610). **FERMÉ (refait)** : 100 % du trim restauré sur les 12 cellules du
   balayage rayon × largeur (20/60/90 × 30/35/40/60).
3. **Morceau coupé aux DEUX bouts et plus court que son rayon** — les deux bouts
   redevenus RONDS. Re-mesuré sur le build final : **0 px² avec le plancher contre
   11 061 sans** ; le « 180 → 10 702 px², ×59 » qui était écrit ici et imprimé par
   le cas 8 n'est reproductible sur aucune des deux versions. **FERMÉ (refait)**
   par le plancher à `r` ; gardé par `banc:plans-coupe` cas 8 (oracle de SURPLUS),
   qui mesure 0 px² au-delà des plans.
4. **Le bout PLAT du surligneur** — l'implication écrite était fausse au code
   (`capEnd === false` = COUPÉ, pas plat ; l'embout marqueur est `tip === 'flat'`).
   **PHRASE CORRIGÉE** dans `PLAN_LAISSE` : un surligneur est protégé par
   `netCut: alpha >= 1` (translucide, donc aucun plan) et par le quad prolongé, et
   non par la fenêtre. ⚠️ RESTE OUVERT : un trait OPAQUE à embout plat existe déjà
   (remplissage `main.ts:11328`, brosse « Rectangulaire » `brushstudio.ts:1583`) —
   c'est là qu'il faudra regarder si l'un des deux garde-fous tombe.
5. **`const bout` hissé au-dessus du court-circuit** — coût 0,26 ms/trait sur 900
   points, sous le bruit (±0,05 ms). **FERMÉ** : l'expression est passée SOUS le
   court-circuit (`cutSFourni || cutEFourni`), donc la phrase du commentaire est
   redevenue vraie sans rien coûter.
6. **`TEMOIN_MARGE = 20` px² au cas 6** — contre un témoin de 25,5 px², un hérité
   qui détruirait près du double passerait encore. **PARQUÉ** : la marge est une
   dispersion de rastérisation, pas une tolérance de régime, et le cas imprime les
   deux valeurs à chaque exécution.
7. **Cas 10 de `banc-coupe-biais`** — n'asserte que le MANQUE, identique sous les
   trois fenêtres (18 px, 1,05 %) : inerte vis-à-vis du changement. **PARQUÉ** —
   il reporte désormais le débord à côté de son assertion, ce qui le rend lisible
   sans le rendre discriminant.
8. **Le +2 px du cas 1 nominal** — l'explication « la borne s'y applique » est
   RÉFUTÉE (la borne est inerte d'un facteur 2 sur ce ruban). **ÉTABLI (refait)** :
   le banc est DÉTERMINISTE — trois passes du même build rendent 257 px à
   l'identique —, donc ce n'était pas de la gigue non plus. C'était une vraie
   différence entre deux builds, de mécanisme non identifié, et la question est
   caduque : le nominal vaut maintenant 10,71 % contre 15,04 % à `cff9a56`.
9. **Le débord du geste BOUT ROND** — la fenêtre retenue le porte de 10,52 %
   (`cff9a56`) à **16,1 %**, parce que le plancher plafonne la fenêtre à `r` sur un
   morceau plus court que la laisse. **PARQUÉ comme arbitrage** : le MANQUE est
   identique (18 px, 1,05 %) sous les trois fenêtres, donc aucune encre n'est
   détruite ; c'est du débord, et le débord a deux correctifs en route (marches 2
   et 3) quand la destruction n'en avait aucun. Le nominal, lui, gagne 4,4 points.
10. **Cas 6 de `banc-coupe-biais` (rotation)** — résidu porté de −1,44 % à
    −2,30 %. La géométrie est EXACTEMENT congruente par quart de tour (0,00 %
    mesuré hors navigateur à ×4), le témoin longitudinal rend 0,00 % mais il est
    DÉGÉNÉRÉ (rectangle aligné). Le résidu vient du chemin de re-pose
    (`applyXformToStroke` + re-tessellation), mécanisme non établi.
    ⚠️ PÉRIMÉ LE JOUR MÊME, corrigé ici le 2026-08-19 : la borne avait été
    portée de 2 à 4 %, mais cet élargissement MASQUAIT une régression et la
    garde du workflow l'a fait REVENIR à 2 (`ROT_MAX = 2`,
    banc-coupe-biais.mjs:200). Cette ligne a déjà induit en erreur le dossier
    de gate (« borne de 4 % ») — leçon n°116, encore.
11. **L'empreinte `7b7ddea7b997`** — introuvable pour la garde. Élucidé par le
    lead : c'est le `shasum` du TEXTE de `git diff -- src/`, pas un blob git.

### ARBITRAGE RENDU PAR REDA (2026-08-19) — le cas 6 rouge est EXPÉDIÉ

Question posée avec l'échange chiffré : débord du lasso 15,13 % → 10,71 %
(−4,42 pt, tout du rabattement des quads) CONTRE une rotation de 90° d'un
morceau coupé qui perd 60 px sur 2 606 (−2,30 %) au lieu de 39 (−1,44 %).
**Décision : expédier, cas 6 rouge assumé.** Le commit part donc avec DEUX cas
rouges documentés — le cas 1 (cible de 1 %, rouge voulu depuis la création du
banc) et le cas 6 (l'échange exact du rabattement, qui porte sa propre
attribution dans sa sortie : HEAD −1,44 · QUAD_LAISSE=0 −1,44). Le mécanisme
navigateur des 21 px supplémentaires est PARQUÉ pour investigation ; le juge
final est le ressenti de Reda au gate.

## CONSTAT N°22 DE REDA (2026-08-19) — parasites de couleur au zoom très profond

> Signalé avec quatre captures : fond de canvas JAUNE, calque 2 peint en orange,
> zoom ×10^5,5 sain ; à ×10^13-14,6 le jaune FAIT SURFACE à travers l'orange en
> bandes et rectangles à bords nets, « en fonction du calque en dessous ou au
> dessus qui n'est pas censé parasiter ». Son HUD montre `traits 0/266 visibles`.

### Reproduit et BISSECTÉ (worktree fdb8dd7, port 5195, gribouillis épais noir,
### plongée au cœur de l'encre par `zoomAtDirect`, capture par palier)

| zoom | encre à l'écran (attendu 100 %) |
|---|---|
| 10^10 → 10^11,2 | **100 %** — sain |
| **10^11,4** | **63,6 %** — bandes à bords DROITS (les parasites de Reda) |
| **10^11,6** | **68,8 %** — fragments |
| 10^11,8 → 10^15 | **0 %** — l'encre a entièrement disparu |

**L'enveloppe réelle meurt à ~10^11,3** — en dessous du ~10^12 annoncé par la
conception (`camera.ts:2` : « zoom composé (f64, ~10^12 de profondeur) ») et
validé au gate de l'étape 2. Aucun garde-fou n'existe : on peut zoomer à 10^15
dans du bruit.

### Trois mesures qui localisent le mécanisme

1. **`?legacy=1` meurt AUSSI** (95 % à 10^11,4 — mieux que le chunké à 63,6 % —
   puis 0 % à 10^12) : la racine est PARTAGÉE (transform/tessellation), pas un
   défaut du moteur chunké, même si le chunké fragmente plus tôt.
2. **Un trait FRAIS posé À 10^12 se rend parfaitement** : la variable qui tue
   est le RATIO `camZoom / drawZoom` (~10^11,3), pas le zoom absolu. Un trait
   dessiné à zoom 1 meurt à ×10^11,3 ; un trait dessiné à 10^12 vivrait
   jusqu'à ~10^23.
3. **Les bords des fragments sont droits** (bandes, biseaux) : quantification
   float32 du GPU — `échelle × coordonnée_locale` à ~2,5×10^11 demande une
   précision relative de ~10^-15 là où le f32 en donne 6×10^-8. C'est le mur
   que la hiérarchie de référentiels d'EP (« coordonnées locales petites par
   nœud, bascule parent/enfant ») existe précisément pour franchir
   (ENDLESS_PAPER_RECHERCHE, cité au CLAUDE.md).

### Les issues possibles, pour l'arbitrage

- **A. Clamper le zoom à l'enveloppe sûre (~10^11)** — une ligne, honnête,
  tue les parasites ; renonce à « quasi illimité » au-delà.
- **B. Ré-ancrage à la volée** : quand `camZoom/drawZoom` d'un trait dépasse
  ~10^10, re-tesseller sa portion visible ANCRÉE près de la caméra (la
  recuisson LOD re-tesselle déjà au zoom — il lui manque le ré-ancrage des
  coordonnées et la levée de son plafond de détail). Enveloppe repoussée d'un
  facteur ~10^11 par ré-ancrage, répétable — c'est le « bascule parent/enfant »
  d'EP en version par-trait.
- **C. Les deux** : clamp d'abord (le mur devient propre), ré-ancrage ensuite
  (le mur recule). 

⚠️ Non élucidé, à mesurer au moment du chantier : la dépendance AUX CALQUES que
Reda décrit (le calque voisin « qui n'est pas censé parasiter ») — le composite
par FBO a peut-être SA propre perte de précision, distincte de celle des meshes.

### ARBITRAGE RENDU PAR REDA (2026-08-19) — constat n°22 : « clamp maintenant, ré-ancrage ensuite »

L'option C. Séquencement acté :
1. **Le CLAMP entre dans la file de la loop**, juste après la tranche « arête du
   lasso » en cours : le zoom bute proprement à ~10^11 (marge sous l'enveloppe
   mesurée de 10^11,3), un banc verrouille « plus un pixel de parasite à la
   butée » et « la butée est ANNONCÉE » (règle UX : jamais d'état sans
   indicateur). ⚠️ Le clamp porte sur le RATIO effectif, pas le zoom absolu —
   un document dessiné à 10^12 doit pouvoir se zoomer à 10^23.
2. **Le RÉ-ANCRAGE à la volée** (bascule de référentiel par trait, version EP)
   devient un chantier nommé — conception d'abord, avec le non-élucidé du
   composite FBO multi-calques dedans.

**RÉVISÉ LE MÊME JOUR (demande explicite de Reda : « je veux qu'il soit beaucoup
— 2 fois plus profond »)** : le chantier zoom REMONTE devant la file découpe.
Ordre acté : arête du lasso (en cours) → clamp 10^11 → **ré-ancrage phase 1**
(mur repoussé à ~10^15, la limite des données f64 — 10 000× aujourd'hui) →
lame droite + ⌘Z en intercalaire → T4→T7 → **hiérarchie de référentiels
phase 2** (le ×10^22 demandé, sans limite ensuite — EP le fait), en chantier
dédié conçu pendant T4-T7. La preuve de la phase 1 est déjà au dossier : un
trait posé À 10^12 se rend parfaitement, la variable qui tue est le ratio.

**AMENDEMENT (Reda, même jour) : « j'en veux beaucoup beaucoup — 10^40 c'est
possible ? »** Oui. La cible de la phase 2 passe de « 10^22 » à **illimitée par
composition** (la hiérarchie multiplie la profondeur à chaque étage), avec une
phase 2b nommée : l'évaluation en PRÉCISION ÉTENDUE logicielle (~134 bits pour
10^40) des quelques arêtes visibles quand on plonge dans du contenu ANCIEN —
coût négligeable, à cette profondeur il n'y a que quelques arêtes à l'écran.
L'honnêteté due : à 10^40 dans un trait posé à l'échelle normale on voit de la
couleur unie ou une arête droite exacte ; la richesse vient de DESSINER à chaque
profondeur, ce que la hiérarchie rend natif (philosophie EP/Fractile).

**SECOND AMENDEMENT (Reda, même jour) : « si on peut aller au-delà, allons-y —
quelle est la limite ? »** Réponse versée telle quelle : il n'y a PAS de limite
dure. La phase 2 se conçoit **SANS PLAFOND** — l'exposant de profondeur est un
ENTIER qui se compose à travers la hiérarchie (i64 ⇒ 10^(9×10^18)), jamais un
f64 qui sature à 10^308. Les limites réelles : la mémoire pour le CONTENU
dessiné (un trait coûte pareil à toute profondeur), et le temps de navigation
(⇒ les repères/bookmarks devront téléporter EN PROFONDEUR — exigence nouvelle
pour la vague repères). Palier de banc à nommer AU-DELÀ de 10^308 pour prouver
que la composition passe là où un nombre seul meurt. Précision des arêtes
anciennes : linéaire en profondeur (134 bits à 10^40, ~3 300 à 10^1000), payée
seulement sur les arêtes visibles.

## LES TROIS ARBITRAGES DE RESSENTI — TRANCHÉS PAR REDA (2026-08-19, avant la campagne 20h)

1. **Le verrou par trait ne bloque PAS la gomme** — « je veux que la gomme
   efface, elle gêne ». La gomme est SOUVERAINE : elle efface tout, verrouillé
   ou non. Le verrou ne protège que de la sélection et du déplacement.
   Conséquence : AUCUN changement de code — c'est le COMMENTAIRE de
   `pileSousPointe` (« hors d'atteinte de toute désignation ») qui ment et se
   corrige. La question de gate n°7 du prompt de reprise est FERMÉE.
2. **QuickShape passe de 550 ms à 1 000 ms** — « environ une seconde c'est
   bien ». La constante `QS_MAINTIEN_MS` reçoit enfin sa SOURCE (leçon n°99) :
   décision Reda 2026-08-19, ressenti Procreate ~1 s. À jouer au banc
   `banc:quickshape` (les cas qui encodent 550 devront suivre — leçon n°116,
   une table nomme sa version).
3. **La gomme cristallisable est GARDÉE** (recommandation acceptée par défaut,
   révocable d'un mot) : QuickShape s'applique à la gomme, parité Procreate ;
   le risque d'accident chute avec le maintien à 1 s.

**CONTRE-ORDRE DE REDA (même heure) : « ah non je suis ta reco = le verrou
complet, et ok pour la gomme cristallisable. »** L'arbitrage n°1 ci-dessus est
INVERSÉ : le verrou par trait protège de TOUT, **gomme comprise** (sens
Procreate, celui que le commentaire de `pileSousPointe` promettait déjà).
Le correctif redevient du CODE : `eraseAt` teste `estVerrouille` dans ses
branches (gomme au trait ET gomme pixel — les DEUX, leçon n°105), avec un cas
de banc qui rougit sans lui (`banc:gomme-ordre` ou cas dédié : un trait
verrouillé survit au passage de la gomme, un déverrouillé meurt — les deux
moitiés). Le commentaire de `pileSousPointe` devient VRAI tel quel.
Les n°2 (QuickShape 1 000 ms) et n°3 (cristallisation gardée) sont confirmés.

## LES QUATRE PARIS, MESURÉS (campagne 20h, rapport-paris.md — 297 l, verdicts par ENSEMBLES)

| pari | verdict |
|---|---|
| 1 · ce qui survit à un aperçu armé (⌘S, galerie, rejeu, import) | **VERT 4/4** — le parent entier, prouvé par ensembles d'ids |
| 2 · la rafale IndexedDB (514 traits, collage) | **VERT** — mais 1 ROUGE trouvé à côté (2c) |
| 3 · l'undo d'un `split` à ~450 groupes | **VERT** — 3 ms, intégrité parfaite |
| 4 · la réjection de paume | **ROUGE** — n'existe pas, et pire (voir A) |

**ROUGE 2c — l'écriture avortée perd des traits EN SILENCE, définitivement.**
`flush()` fait `dirty.clear()` AVANT le commit, aucun gestionnaire sur le chemin
débouncé. Mesuré : un seul `transaction.abort()` (= quota atteint, éviction,
base abîmée) → **20 traits perdus au rechargement, 0 message, bandeau jamais
appelé**. Forme exacte de la leçon n°36. → TRANCHE DE CORRECTION en file :
re-marquer `dirty` sur abort/error + appeler `suspendreSauvegarde()`.

**ROUGE 4-A — une paume brève coûte DEUX traits.** Un second contact < 350 ms
pendant un tracé : `abandonGeste()` jette le tracé en cours ET éteint
`gestureActive` — puis, au relâché, la garde du tap-2-doigts (`nav.ts:829`)
teste `!gestureActive()`… désarmée par l'étape d'avant → `undo()` → **le trait
PRÉCÉDENT disparaît aussi**. Motif de `c044a14` pris par l'autre bout :
l'extinction du drapeau ouvre la porte que le drapeau gardait. → TRANCHE DE
CORRECTION en file : le tap-undo doit lire l'état AU CONTACT, pas au relâché.
La réjection de paume COMPLÈTE (équiv. « Disable touch actions » Procreate)
reste HORS RUN : exige la tablette de Reda et une préférence produit.

---

# CONSTAT N°23 (Reda, 2026-08-19) — l'encre DISPARAÎT au zoom profond malgré la loupe

**Le signalement** : « j'ai fait ⌘R et j'ai toujours le bug à 10^14,9 » puis, repro
exacte : Repère 7 (×3,919e14), « le fond est censé être orange mais on voit le fond
de canvas ». HUD au même instant : loupe 20/24 actives, « pire écart 4,1e-5 px » —
l'indicateur certifiait le parfait pendant que l'écran montrait le défaut.

**L'enquête** (agent enq-zoom23, lecture seule, contexte navigateur neuf, rapport
complet `rapport-constat23.md` au scratchpad de session + captures c23*) :

1. **L'étage coupable est le MESH SOUS LOUPE lui-même** — prouvé par coupure
   d'étage : sans le champ de chunks l'image est bit-identique ; sans les meshes,
   plus un pixel d'aplat. Tuiles hors de cause par constat (`farMode=false`,
   0 enfant) ; calques hors de cause pour CE symptôme.
2. **Rien ne « perce » : l'encre est ABSENTE.** À ×3,9e14, image de référence et
   image meshes-coupés sont identiques au bit (SHA-1 `e7d0566b`) alors que les
   24 loupes sont posées, visibles, positionnées. Le fond est ce qui reste.
3. **La loi du mur, mesurée** : la grandeur qui casse est **l'ÉTENDUE À L'ÉCRAN du
   mesh** = étendue_du_trait × camZoom/drawZoom, seuil empirique **~10^15 px**
   (trait 660 px → mur à ~10^12,5 ; trait 40 px → mur à ~10^13,5). La loupe corrige
   la TRANSLATION (ancre), pas l'ÉTENDUE : au fond du zoom l'écran tombe DANS un
   triangle dont les sommets sont à ~10^17 px, que le rastériseur f32 ne couvre plus.
   C'est le raffinement du n°22 (dont le « ratio 10^11,3 » était l'étendue d'un
   gribouillis particulier).
4. **Deux instruments MENTENT, à corriger avant tout banc du correctif** :
   `precisionEcran()` ignore le terme d'étendue (loi complète :
   `max(A, étendue_écran) × 2⁻²⁴`) ; et `renderer.extract` ne rend PAS ce que
   l'écran montre à ces zooms (0 % vs 29,6 % mesurés au même instant) — le 51/0 de
   `banc:zoom-profond` est vert sur cet instrument-là.
5. **Le composite (3 calques) est faux AUTREMENT** : il ne fabrique pas d'aplats,
   il PERD toute l'encre à ces zooms (100 % → 0 %). La piste « calques » du n°22
   reste ouverte sur la combinaison exacte de Reda (non reproduite : pas de porte
   de banc pour la couleur active).
6. **Non vérifié** : `?legacy=1` ; l'origine matérielle exacte du seuil ~10^15 px
   (empirique, deux encadrements).

**Le correctif** : la tranche **T3 « clip au visible »** (`docs/zoom-profond.md`,
phase 1) — ne tesseller que la portion visible, ré-ancrée ; `optionsEcran()` doit
BORNER en plus de décaler, `tessellateStroke` accepte une fenêtre, `recalerLoupe`
se rebranche sur la fenêtre (plus seulement l'ancre) ; les capuchons des bouts
coupés ne doivent pas apparaître au bord de l'écran. Sans elle, la loupe n'achète
rien au-delà de ~10^12. En chantier (campagne ZOOM∞), instruments d'abord.

## CONSTAT N°24 (2026-08-22, gate mur-f64) — le popover Partager DÉBORDE de l'écran sans affordance : le bouton « Exporter le document (.encre) » était introuvable

Reda, cherchant l'export `.encre` (section « Document », tout en bas du
popover Partager) : « je pense que c'est ici mais c'est tronqué… si je
dézoome avec les paramètres Google je le vois […] il y a effectivement un
scroll qui peut se faire mais c'est vraiment pas intuitif ». Le popover est
plus haut que la fenêtre (à 1470×738 logiques il dépasse), le scroll interne
existe mais RIEN ne le signale (pas d'ombre de débordement, pas de
scrollbar visible, pas de coupure franche d'un élément qui suggère la
suite) — il a fallu réduire le zoom du NAVIGATEUR à 75 % pour voir le
bouton. Violation directe de la règle UX de Reda (« jamais d'état sans
indicateur ni sortie ») appliquée au layout. À FAIRE (audit demandé par
Reda) : passe layout/UX sur TOUS les popovers — max-height ≤ vh avec marge,
scroll visible (scrollbar stable ou ombres haut/bas), et l'action la plus
critique jamais reléguée sous le pli sans indice. À câbler dans la passe
design/thème (vague 10) ou en tranche courte dédiée si elle mord avant.

## CONSTAT N°25 DE REDA (2026-08-22) — LE DÉPLACEMENT DANS LE PANNEAU DES REPÈRES EST CASSÉ : deux lignes se superposent, le placeholder ne dit pas où ça atterrit

**Signalé en direct, capture à l'appui** (« note qu'il y a un bug de déplacement…
et répare cela quand tu peux »), panneau des repères ouvert sur SON document
(~15 repères, dont plusieurs profonds à `×8,4e46`, `×8,56e34`, `×4,2e9`), pendant
le glisser d'une ligne nommée « 10^9.1 ».

**LES DEUX SYMPTÔMES, tels que sa capture les montre** (il a fléché les deux) :
1. **EN HAUT DE LISTE, DEUX LIGNES SE CHEVAUCHENT** — « bug 2 dans encoi…
   ×4210837576 » et « 10^9.1 ×0.26 é1 » sont dessinées l'une par-dessus l'autre,
   à cheval sur environ une demi-hauteur de ligne, texte illisible.
2. **L'EMPLACEMENT DE DÉPÔT NE CORRESPOND À RIEN DE VISIBLE** — un cadre en
   pointillés bleus, vide, à un endroit ; et la ligne « 10^9.1 » apparaît AUSSI
   plus bas, en grisé, sous « ADAM ».
Autrement dit, pendant le geste, la ligne déplacée semble affichée à DEUX
endroits (collée en haut de liste ET à sa place d'origine en fantôme) pendant
que le placeholder est à un TROISIÈME.

**PISTES À CONFIRMER OU RÉFUTER PAR LA MESURE** (aucune n'est retenue avant
reproduction — motif n°101) : l'élément traîné sorti du flux sans réservation de
sa place, ou laissé dans le flux et translaté ; un index de dépôt calculé sur une
liste DÉJÀ mutée ; une hauteur de ligne supposée CONSTANTE alors que la capture
montre des lignes de hauteurs différentes (noms tronqués, dossier repliable
« Dossier 2 · 0 ») ; un `scrollTop` oublié — la liste dépasse la fenêtre et le
panneau est coupé en bas sur sa capture.

**TRAITÉ EN PARALLÈLE du chantier zoom** (agent `impl-dragreperes`, périmètre
strict : `src/rowdrag.ts`, `src/reperes.ts`, le DOM/CSS du panneau — interdiction
de toucher aux fichiers et aux bancs du chantier zoom sans arbitrage). Exigences
posées : reproduire AVANT de corriger (le défaut est visuel et transitoire →
planche-contact, leçon n°32), diagnostiquer au MÉCANISME, un cas de banc DOM
permanent qui rougit sur l'arbre nu et verdit sans réécriture, et la vérification
de la règle UX de Reda sur les sorties de geste (Échap, pointercancel, relâché
hors zone, souris hors fenêtre : ni fantôme ni placeholder orphelin — leçon
n°49).

## CONSTAT N°26 (2026-08-22, trouvé en mesurant le n°25) — UN DOSSIER DE REPÈRES NEUF PARAÎT IMPOSSIBLE À PEUPLER DEPUIS L'INTERFACE

**Trouvé par l'implémenteur du drag en cherchant à exercer la réaffectation de
dossier** (son oracle compare `nom@dossierId` par repère, donc il aurait vu une
réaffectation — mais il n'a pas pu MONTER la scène par un chemin utilisateur).
**Corroboré par la capture de Reda du constat n°25** : son panneau y affiche
« **Dossier 2 · 0** » — un dossier qu'il a créé et qui contient zéro repère.

**LE MÉCANISME, LU AU CODE (non mesuré, à confirmer)** : `dossierALaPosition`
exige que le repère AVANT et le repère APRÈS la position d'arrivée portent le
MÊME `dossierId` **défini** ; et l'entête de dossier ne porte pas de
`data-stack`, donc on ne peut pas viser « dedans » au glisser. Depuis un
document où aucun repère n'a encore de dossier, **aucune position ne satisfait
cette condition** : le bouton « Dossier » créerait un rangement qu'on ne peut
pas remplir. Les dossiers venus d'un `.encre` IMPORTÉ fonctionnent, eux
(`chargerReperes` accepte `dossierId`, et un glisser entre deux membres marche).

**PORTÉE** : si le mécanisme est confirmé, la fonctionnalité « ranger ses
repères en dossiers » est inutilisable pour un document créé dans l'app — ce
qui est le cas de tous les documents de Reda. À VÉRIFIER AVEC LUI d'abord
(peut-être a-t-il un chemin que nous n'avons pas vu : menu contextuel,
raccourci, glisser sur l'entête).

**HORS PÉRIMÈTRE des deux diffs du drag** (déclaré comme tel par
l'implémenteur, qui a préféré le remonter plutôt que d'élargir son diff — et
qui a qualifié son propre cas de banc de « VRAI mais FAIBLE » sur ce point,
faute de pouvoir monter la scène). Tranche à part, après arbitrage.

### CONSTAT N°26 — DIAGNOSTIC ÉTABLI PAR LA MESURE (2026-08-22)

**PROUVÉ : un dossier de repères ne peut que se VIDER, jamais se remplir.**
Le premier membre est inatteignable, le deuxième aussi, et une fois vidé le
dossier disparaît.

**L'inventaire du code borne l'espace de recherche** : `src/reperes.ts`
n'installe que onze écouteurs (renommage, boutons de rangée, double-clic,
`pointerdown` de rangée, pli, trois boutons de barre, bouton de barre haute).
**Aucun `contextmenu`, aucun `drop`/`dragover` HTML5, aucun raccourci**, et
l'entête de dossier n'appelle jamais `drag.begin`. La SEULE écriture possible
d'un `dossierId` est `deplacer()`, appelée par un glisser de rangée.

**LE BALAYAGE EXHAUSTIF (et non un échantillon de trois endroits)** : un repère
glissé sur **41 ordonnées successives** (pas de 6 px), de 10 px au-dessus de la
première rangée à 10 px sous l'entête, entête comprise → **0 entrée dans le
dossier**. Une cible qui existerait aurait été traversée. Glisser l'entête
elle-même : 0 fantôme (non saisissable). Clic droit : aucun menu (38 nœuds de
`body` avant, 38 après). Double-clic : renomme, ne range pas.
NON testé, et dit comme tel : le multi-touch à deux doigts et un éventuel geste
de trackpad — **Reda est le seul à pouvoir dire s'il fait autrement**.

**L'ESCALIER, chaque marche mesurée** : 0 → 1 membre **IMPOSSIBLE** ;
**1 → 2 membre AUSSI IMPOSSIBLE** (testé au-dessus, au milieu et en dessous du
membre unique — un dossier à un seul membre est déjà condamné) ; 2 → 3 **MARCHE**
(glissé entre deux membres) ; **sortir marche** ; **sortir le DERNIER membre
SUPPRIME le dossier du document** — la porte se referme définitivement.
Mécanisme : `dossierALaPosition(index)` exige que le repère AVANT **et** celui
APRÈS portent le même `dossierId` défini ; l'entête n'ayant pas de `data-stack`,
`dropTargetIndex` l'ignore et vise toujours un repère voisin.

**LE MODÈLE SAIT FAIRE — c'est le chemin d'ENTRÉE qui manque** : import `.encre`
vérifié pour de vrai (manifeste patché hors app, gzip, `ENCREDOC`, JSON paddé aux
espaces — le padding aux zéros a été REFUSÉ par l'import en nommant la cause, bon
point pour ses gardes) → dossier à deux membres présent, entête rendue avec ses
membres en retrait.

**DEUX DÉFAUTS VOISINS, mesurés en route** :
1. **Un dossier vide qui n'est plus le dernier créé devient INVISIBLE tout en
   restant dans le modèle ET dans le fichier** : après deux créations, le
   document porte `[{id:7},{id:9}]` mais `rendre()` n'affiche que l'entête du
   second (la boucle ne rend une entête que pour un run de MEMBRES, et le
   repêchage final ne concerne que `dossierNeuf`). Effet de bord mesuré : un `✕`
   sur la seule entête visible en supprime **DEUX** (celui qu'on vise, plus
   l'invisible que `normaliser()` balaie).
2. **Un dossier vide ne survit pas au rechargement** : `[{id:2}]` avant, `[]`
   après. Le travail de qui crée ses dossiers « pour plus tard » est perdu.

**LA FORME DU REMÈDE PROPOSÉE (non écrite — Reda arbitre)**, en trois pièces
parce que le blocage est en escalier : (1) l'entête devient une cible de dépôt
(elle porte un `data-stack`, un dépôt dessus signifie « dans ce dossier ») — et
il faut alors RENDRE l'entête de TOUT dossier vide ; (2) la règle « strictement
entre deux membres » s'assouplit AU BORD (juste sous le dernier membre, juste
au-dessus du premier) — `normaliser()` rétablit déjà l'invariant « membres
consécutifs » après chaque mutation ; (3) un dossier vide doit survivre à la
normalisation et au rechargement, sinon (1) ne sert que le temps d'une session.
**LA QUESTION DE FOND, POUR REDA** : un dossier se remplit-il **en y déposant**
(Finder, Procreate) ou **englobe-t-il une plage** de la liste ? Les deux modèles
existent et le second changerait la forme du remède.

## CONSTAT N°27 (2026-08-22, trouvé en diagnostiquant le n°26) — APRÈS UN IMPORT `.encre`, LE PANNEAU DES REPÈRES OUVERT MONTRE ENCORE LA LISTE DU DOCUMENT ABANDONNÉ

**Mesuré**, en renommant les repères dans le fichier importé : le document
contient `["IA","IB@900",…]` pendant que l'écran affiche encore
`["Repère 5","Repère 4",…]` et **zéro entête de dossier**. Les rangées sont
alors **inertes** (leurs closures tiennent les anciens objets, `deplacer` sort
sur `indexOf === -1`), et **un clic emmènerait la caméra vers la pose d'un
repère qui n'existe plus**.

**MÉCANISME** : `remplacerDocument` (`src/main.ts` ~19282) appelle
`chargerReperes` puis `persist.markBookmarks`, mais **PAS
`rafraichirReperes()`** — alors que son voisin, trente lignes plus loin, appelle
`panel.refresh()` pour les calques en expliquant qu'« un panneau qui montre la
pile du document précédent serait un indicateur qui ment ». Même phrase, même
besoin, un cran plus loin (famille n°115 : le jumeau connu corrigé, l'autre
oublié).

⚠️ **PRIORITÉ : ce défaut est SUR LE CHEMIN DE LA RESTAURATION DE REDA.** Le
réimport de sa sauvegarde `.encre` est précisément l'opération concernée ; s'il
le fait avec son panneau de repères ouvert, il verra ses anciens repères, et un
clic l'emmènerait vers une pose qui n'existe plus. **À corriger AVANT de lui
proposer la restauration.**

### CONSTAT N°27 — CORRIGÉ, ET L'INVENTAIRE DES JUMEAUX (2026-08-22)

**Correctif** : `rafraichirReperes()` en DERNIÈRE instruction de
`remplacerDocument`. La place est décidée par le RISQUE, pas par la fonction :
les commentaires B1/B3 qui encadrent ce bloc protègent une file d'écritures
contre une exception (levée entre deux marks → base hybride ; levée entre
`markGrain` et `compact` → clefs de l'ancien document survivant sous des ids
occupés, leçon n°36), donc le seul appel d'INTERFACE n'a rien à faire dans cette
fenêtre. Sabotage qui le prouve : le même appel placé AVANT `chargerReperes`
fait retomber les 4 cas — **la position compte, pas seulement la présence**.
Banc `banc:import-panneaux` : NU 6 OK · 4 KO → PATCHÉ 10 OK · 0 KO, CP tombée.
L'oracle exige des noms DISCERNABLES (le fichier renomme ses repères `IA`…`IE`) :
avec les noms d'origine, les deux listes se ressembleraient et le cas passerait
par coïncidence. Et il assère l'INERTIE, pas seulement l'affichage : sur le nu un
glisser laisse le document `inchangé`, sur le patché il agit — le
rafraîchissement rend des rangées VIVANTES.

**LA RAISON COMMUNE, et c'est elle qui empêchera le troisième oubli : tous ces
panneaux se resynchronisent à l'OUVERTURE, jamais sur un CHANGEMENT DE DOCUMENT.**
Le défaut n'existe donc que pour un panneau **déjà ouvert** pendant l'import —
exactement le cas de Reda restaurant sa sauvegarde avec ses repères sous les yeux.

**INVENTAIRE de ce que `remplacerDocument` recharge** :
| rechargé | surface | rafraîchie ? |
|---|---|---|
| calques | panneau Calques | oui (`onChange`) |
| groupes | entêtes de groupe | oui, **PAR ACCIDENT** (`setBackground` renotifie sans garde d'égalité) — mesuré vert, rien ne le documente |
| fond | rangée « Fond de canvas » | oui |
| **repères** | panneau Repères | **NON → corrigé ici** |
| **session 🏠** | prédéfini du panneau Repères | **NON re-notée** (mesuré : reste `{0,0,1}` quand la caméra du fichier est à 12345) — invisible tant qu'on ne clique pas 🏠, qui ramène alors à la vue d'un AUTRE dessin. **ROUGE CONNU au banc** (`dette: 'n°27-session'`), une ligne pour le fermer |
| guides / texte / grain | leurs panneaux | **NON si déjà ouverts** (`majPanneau`/`refresh` ne jouent qu'au changement d'ouverture) — hors de `remplacerDocument` par nature, à découper |
| thème | — | **DÉCISION DOCUMENTÉE, PAS UN OUBLI** (rectifié le jour même par l'auteur de l'inventaire) : `main.ts:18983-18994` explique que le thème est une préférence d'APPLICATION, pas une propriété du document — « hériter du thème d'autrui changerait la couleur sous la main de celui qui importe » ; il est écrit au manifeste **pour information** (un lecteur futur pourra proposer de l'adopter), et le FOND du canvas, lui, appartient au document et EST restauré. Ni correctif ni doc à ajouter |

⚠️ **UNE CONCLUSION RÉFUTÉE PAR SON AUTEUR AVANT PUBLICATION** : il allait
livrer « les groupes de calques sont périmés aussi » (`restoreAll` notifie,
`loadGroups` non — le commentaire du jumeau IndexedDB le dit mot pour mot). FAUX
de deux lignes : `setBackground` renotifie juste après, **sans garde d'égalité**.
Vérifié puis MESURÉ (import d'un fichier à un calque renommé, panneau ouvert : il
suit, et **vert sur l'arbre nu aussi**). Le cas reste au banc comme SENTINELLE :
la protection est ACCIDENTELLE, et le jour où `setBackground` gagnera la garde
d'égalité que `setBackgroundVisible` porte déjà, ce cas tombera et dira pourquoi.
Famille B16 (l'équilibre par accident, daté).

## CONSTAT N°28 DE REDA (2026-08-26 00:20, notes + capture, consigné le 2026-09-01) — « BUG ROTATION D'UNE SÉLECTION »

Capture : `docs/captures-reda/2026-08-26/01-rotation-selection.png`. Document à
trois rangées (« Calque 4 » sélectionné = un trait fin gris isolé, « Calque 1 »
= le tag noir, Fond de canvas). Sous l'outil Transformation, ce trait est
sélectionné, boîte TOURNÉE (champ d'angle à **−25°**, mode Uniforme), poignée
verte de rotation et point jaune visibles. Deux flèches rouges de Reda : sur la
vignette de « Calque 4 » et sur la boîte. Son seul énoncé est le titre : « Bug
rotation d'une sélection ». Le défaut exact n'est PAS lisible sur la capture
seule (le trait paraît décalé de sa boîte ; la vignette ne montre pas la
rotation ?). → **À REPRODUIRE en parcours humain (bloc 0 de la campagne) AVANT
toute hypothèse** : dupliquer un calque, sélectionner un trait, tourner de −25°
à la poignée puis au champ ; comparer boîte / encre / vignette / undo, capture à
chaque pas. **Statut : REPRODUIT (nœud jaune) et CORRIGÉ le 2026-09-02, commit 6da69d9 — campagne de finalisation, bloc 2.**

## CONSTAT N°29 DE REDA (2026-08-26) — CALQUE DUPLIQUÉ + ALPHA LOCK + RECOLORÉ, PUIS DÉPLACÉ : « tout le bruit des traits » apparaît, et « le déplacement se fait en aveugle »

Ses mots : « j'ai dupliqué un calque puis activé l'option alpha, j'ai mis une
couleur sur les tracés de ce calque, lorsque j'ai voulu le déplacer j'ai tout le
bruit des traits appliqué sur ce trait et même ceux qu'on n'est pas censé voir
apparaître lors du déplacement, plus le déplacement se fait en aveugle l'aperçu
ne suit pas le déplacement en direct… »

Capture `02-alpha-lock-deplacement.png` : deux rangées « Calque 1 » (l'original
et sa copie ; la copie, sélectionnée, porte le badge **a** = Alpha Lock), la
copie recolorée gris-bleu ; boîte de transformation autour de tout le tag ;
flèche rouge sur une frange ROUGEÂTRE le long du bord gauche du bloc — l'encre
« qu'on n'est pas censé voir ».

Deux défauts DISTINCTS : **(a)** pendant le déplacement d'une sélection sur un
calque recoloré sous Alpha Lock, l'aperçu montre des traits sous-jacents ou
masqués (bruit, frange d'une autre couleur) ; **(b)** l'aperçu ne suit pas le
pointeur, le résultat n'apparaît qu'au relâché. À vérifier au code avant tout :
l'aperçu de déplacement passe-t-il par le COMPOSITEUR des calques (Alpha Lock,
opacité, visibilité) ou par les meshes bruts ? est-il rendu à chaque frame
pendant le glisser (cf. « six drapeaux au lieu d'une machine à états », 11B) ?
**Statut : (a) REPRODUIT et CORRIGÉ le 2026-09-02, commit f191b52 ; (b) NON reproduit (l'aperçu suit) — à revoir avec Reda sur son document.**

## CONSTAT N°30 DE REDA (2026-08-26) — ENTRÉE DOIT VALIDER, DÉSÉLECTIONNER ET REVENIR À LA POINTE

« J'aimerais que lorsque j'utilise la sélection et que je fais des
modifications avec ce que j'ai sélectionné, la touche Entrée valide les
changements faits puis désélectionne automatiquement la sélection pour revenir
à la pointe. »

Cible : **Entrée** = appliquer la transformation en cours, vider la sélection,
réactiver l'outil de dessin précédent ; **Échap** = annuler la transformation
(et, arbitrage encore ouvert du 31/08, fermer ou non le panneau). Règle UX de
Reda : jamais d'état sans sortie évidente. **Statut : CODÉ le 2026-09-02, commit eb3507f (⏎ valide dès qu'un geste a modifié, Échap en vol annule et garde la sélection).**

## CONSTAT N°31 DE REDA (2026-08-26) — LE MODAL DE SÉLECTION EST « TRÈS MAL PRÉSENTÉ », « BEAUCOUP TROP D'OPTIONS SUR UN SEUL MODAL », « TOUT EST POSÉ EN VRAC »

« Je n'y comprends rien en tant qu'utilisateur… il faut revoir cela. »
Capture `03-modal-selection.png` (cadre rouge de Reda sur le modal) : quatre
rangées, une trentaine de boutons — modes (Lasso, Polygonal, Rectangle,
Ellipse, Automatic), booléens (Ajouter, Retirer, Intersecter, ⚙), Copier→calque,
Couper→calque, Uniforme, Libre, Distort, Magnétisme, angle, ↻45°, Retourner H/V,
Réinitialiser, Supprimer, ⤒↑↓⤓, Grouper, Verrouiller, Recentrer, Simplifier…,
Même couleur, Même brosse, Même calque, Inverser.

Cible (cap V1 = parité Procreate, `docs/procreate-handbook/` § Selections et
§ Transform) : **DEUX barres**, selon l'outil actif — **Sélection** (Automatique
· Main levée · Rectangle · Ellipse | Ajouter · Retirer · Inverser · Copier/Coller
· Adoucir · Enregistrer/charger · Remplir · Effacer) et **Transformation**
(Libre · Uniforme · Distorsion · Déformation | Magnétisme · Retourner H ·
Retourner V · Rotation 45° · Ajuster à l'écran · Réinitialiser). Le reste (ordre
⤒↑↓⤓, Grouper, Verrouiller, Même couleur/brosse/calque, Simplifier) quitte le
modal pour un menu secondaire ou le menu contextuel. **Statut : maquette écrite (campagne, maquette-n31.md), codage en cours (bloc 3).**

## CONSTAT N°32 DE REDA (2026-08-26) — ON PEUT DESSINER AVEC UN MODAL OUVERT (brosses, couleur…)

« La navigation entre outils de manière générale : on peut dessiner avec le
modal des brush ouvert, idem pour la couleur, etc. »

Cible Procreate : un popover (bibliothèque de brosses, couleur, calques,
réglages) se ferme au premier geste sur le canvas, et le geste qui ferme NE
DESSINE PAS (vague 4 : la paume ou le tap qui ferme ne coûte pas de trait).
Inventorier d'abord tous les popovers et leur sortie (règle UX : indicateur +
sortie). **Statut : CODÉ le 2026-09-02, commit d664bf5 (inventaire des 10 popovers, fermeture au premier posé, geste consommé).**


## CONSTAT N°33 — TROUVÉ PAR LA CAMPAGNE (2026-09-02, bloc 2, tranche N29a) — UN TRAIT TRACÉ SOUS ALPHA LOCK À OPACITÉ < 1 EST INVISIBLE PENDANT LE TRACÉ

Mesuré au banc `banc:alpha-lock` (cas 4) : calque avec encre + Alpha Lock, brosse à opacité 0,5
réglée par le vrai curseur, geste posé sans relâcher sur l'encre → **0 px** de la teinte du ruban
pendant le tracé, **6 140 px** après le lâcher (×0,00). Le même geste à opacité 1 rend ×1,00
(cas 5, isolement) : seule la combinaison verrou + opacité < 1 est en cause.

Mécanisme (`src/main.ts` ~15705 et ~15725, même `pointerdown`) : le ruban vif porte le blend
`alpha-lock` (DST_ALPHA, lit l'alpha de la DESTINATION) ET un AlphaFilter dès que l'opacité est
< 1 — or un filtre rend son sujet dans une RenderTexture vide, où DST_ALPHA = 0 : rien n'est écrit.
Troisième objet frappé par la même cause que le n°29 (mesh individuel du glissement) — leçons
n°52/63 transposées du depth buffer à l'alpha de destination.

Arbitrage rendu à la place de Reda (règle : la sensation d'abord ; « invisible puis qui apparaît
d'un coup » est pire que « visible, légèrement plus dense aux auto-croisements », leçon n°60) :
sous verrou, le ruban vif porte son opacité EN DIRECT (`liveMesh.alpha`), sans filtre — avec
la branche `else` qui remet l'alpha à 1 (objet de session réutilisé, leçon n°49). Réversible ;
la voie de fond (rendre le ruban vif dans le compositeur du calque) reste une tranche à part.
**Statut : corrigé dans la foulée (N29b), à juger au ressenti par Reda (auto-assombrissement
pendant le geste, dédupliqué au lâcher).**


## PARQUÉS DU CORPUS DES BANCS (campagne de finalisation, bloc 4, 2026-09-02)

Trois KO du corpus (docs/corpus-bancs.md, familles O et Q) sont laissés KO à dessein ; le détail
et la table complète sont dans docs/archives-campagnes/campagne-finalisation/bloc4.md.

- **O09 — deux doigts posés pendant un trait stylet.** Le corpus attend « le trait continue » ;
  le pupitre D81 (décision de Reda du 19/08, vague 4) dit « paume brève = le trait EN COURS meurt,
  le précédent survit ». Les deux lignes se contredisent : c'est à Reda de trancher, pas au banc.
  Mesuré : témoin apparié 4 → 5 traits, avec deux doigts 5 → 5, aucun undo, rien de muet.
- **Q06 — Échap pendant un glisser avec un popover ouvert.** Un Échap ne fait qu'UNE chose (N30 :
  en vol, il annule le geste) ; depuis N32 un popover ancré ne survit pas au posé qui démarre le
  glisser, le cas ne concerne plus que le compagnon Couleur détaché. Sortie : un second Échap.
- **Q17 — le harnais ne détecte pas un cas transitoire joué sans `ticker.stop()`.** C'est une
  discipline PAR BANC (docs/corpus-bancs.md § Doctrine), pas un garde générique possible sans
  connaître le cas ; 0 des 66 fichiers de banc n'en porte, le risque est nommé.
