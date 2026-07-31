# Vague 8 — Texte & guides de dessin

> Plan de tranches. Branche `vague8-texte`, chaînée sur `vague7-exports`.
> Dossier de gate : `docs/tests-vague8.md`. Régime marathon (décision Reda
> 2026-07-29) : aucun arrêt de tranche pour test manuel, gate global à la fin,
> **jamais de merge sur `main` sans le « c'est bon »**.
>
> Sources : `docs/prompts-reprise.md` § MARATHON rangée VAGUE 8 ;
> `docs/plan-vagues.md` § vague 8 ; `docs/comparatif-procreate.md` §1.11
> (lignes 317-320), §1.6 (grain/Dual Brush, lignes 146-147), §2 rangée 8 ;
> `docs/procreate-handbook/drawing-guides.md` et `text.md` ; les leçons
> n°59, 61, 66, 76, 77 ; et le code réel (`main.ts`, `tessellate.ts`,
> `chunks.ts`, `quickshape.ts`, `camera.ts`, `history.ts`).

## 0. Les cinq faits de code qui écrivent ce plan

Le cadrage a lu le moteur avant d'écrire le plan. Cinq mesures valent plus
qu'un chapitre de conception — et trois d'entre elles **déplacent** le plan par
rapport à ce que le comparatif annonçait.

### (A) Il existe UN entonnoir d'ingestion, et un seul

`ingerer()` — `main.ts:1363-1386` — est traversé par **tous** les points du
geste : le posé (`main.ts:3893`), chaque `pointermove` (`main.ts:4066`) et
chaque échantillon coalescé (`main.ts:4061`). Sa chaîne est courte et ordonnée :

```
stabiliserPoint(x, y, t)  →  avancerPrediction(px, py, t)  →  cumul de pression
                          →  return [px, py, canalLargeur(...)]
```

C'est là, et nulle part ailleurs, que le **Drawing Assist** s'insère. Et sa
place exacte dans la chaîne n'est pas un goût : voir §4 Décision C.

### (B) Il existe UN point de finalisation, et un seul

`endStroke()` — `main.ts:4160-4223` — compacte `livePoints` en `Float32Array`
relative au premier point, appelle `addStroke(...)`, `mountStroke`,
`tiles.invalidate`, `history.push({ type: 'add', id })`, `persist.markDirty`.

C'est là que la **symétrie** émet ses répliques. Une seule fonction à toucher
pour que le document en reçoive N au lieu d'un.

### (C) Le ruban vif se tessellise UNE fois par frame — et sa géométrie est partageable

`main.ts:5119` : `tessellateStroke(livePoints, liveBrush)`, une fois par frame
au plus, uploadée par `uploadLive()` (`main.ts:1106-1111`) qui **remplace les
`data` des buffers** d'une `MeshSimple`. Conséquence directe et décisive pour la
symétrie : **N meshes qui partagent UNE géométrie** coûtent une tessellation et
N appels de dessin, pas N tessellations. Chaque réplique ne porte qu'une
matrice. C'est ce qui rend la symétrie temps réel abordable (§4 Décision A).

### (D) L'encre n'a AUCUNE coordonnée de texture — nulle part

Deux mesures, et elles se répondent :

- `tessellate.ts:111` — `let scratchUv = new Float32Array(posCap)` avec le
  commentaire d'origine : **« jamais écrit : que des zéros »**. La géométrie de
  tout trait du projet sort avec des UV nuls (`tessellate.ts:778`).
- `chunks.ts:20-24` — le shader partagé du champ chunké déclare exactement
  `aPosition` (vec2), `aColor` (vec4), `aDepth`, `aBirth`. **Pas d'attribut UV,
  pas de sampler, pas de texture.** L'encre cuite est une couleur par sommet.

C'est le chiffre du mur « grain / Shape / Dual Brush » (§5 Mur n°1) — et c'est
aussi ce qui désigne le SEUL grain à notre portée (tranche 8.9).

### (E) Le motif d'overlay monde existe déjà, prouvé au zoom extrême

`drawSelectionLasso()` — `main.ts:3371-3401` — garde le lasso en **coordonnées
monde** (`selLassoWorld`) et le projette à chaque frame :

```js
const ax = (w[i * 2]! - camera.x) * camera.zoom + camera.viewW / 2
```

…dans un `Graphics` de l'`app.stage` (`main.ts:1116-1118`), donc en espace
écran, hors du champ de chunks, hors des tuiles, hors de l'export. C'est
exactement le contrat dont les guides ont besoin, et il est déjà validé à
travers l'origine flottante et le zoom composé. **Les guides n'inventent pas de
mécanisme : ils réutilisent celui-là** (§4 Décision B).

### Et un sixième, plus petit, qui ouvre une tranche

`quickshape.ts` n'exporte que deux formes : `kind: 'line'` (l.14) et
`kind: 'ellipse'` (l.17). Le handbook (`drawing-guides.md` §8) en liste six —
lignes, **arcs**, **poly-lignes**, ellipses, **triangles**, **quadrilatères** —
plus la contrainte à deux doigts, les crans de 15° et le mode **Edit Shape** à
nœuds. QuickShape appartient à la section « guides » du handbook : sa parité est
donc du ressort de cette vague, et elle est chiffrable (tranche 8.6).

## 1. La distinction qui structure toute la vague

Procreate range **symétrie** et **Drawing Assist** sous le même interrupteur (le
handbook note même que l'assist est « activé par défaut pour la symétrie »).
Chez nous ce sont **deux mécanismes qui n'ont rien en commun**, et les
confondre ferait une tranche impossible à mesurer :

| | Symétrie | Grille / Iso / Perspective |
|---|---|---|
| Ce que ça fait au point entrant | **rien** | le **projette** sur une droite |
| Ce que ça fait au geste | **émet N traits** | en émet toujours **un** |
| Où ça vit dans le code | `endStroke` + le ruban vif | `ingerer` |
| Ce que ça peut casser | le document (N× les enregistrements) | **le trait lui-même** |
| Réversible en éteignant ? | oui, trivialement | oui, si le neutre est un court-circuit (leçon n°76) |

**La symétrie est un ÉMETTEUR. Le Drawing Assist est un FILTRE.** L'un multiplie
la sortie, l'autre modifie l'entrée. C'est pour ça que la symétrie passe en
premier (elle ne touche pas le chemin pointeur→pixel) et que l'assist attend
d'avoir des guides à quoi s'accrocher.

## 2. Les tranches

Ordre argumenté au §3. Chaque tranche est livrable seule.

| # | Tranche | Contenu | Pourquoi ici | Taille |
|---|---|---|---|---|
| **8.1** | **Socle de guides + SYMÉTRIE V/H** | Overlay monde (motif §0-E) + éditeur commun (couleur, opacité, épaisseur, nœud bleu = position, nœud vert = rotation, Reset, persistance par document) ; **moteur de réplication** : aperçu vif à N meshes / 1 géométrie, N enregistrements au lâcher dans **un seul** `batch` d'historique | Le meilleur rapport valeur/effort de la vague (comparatif l. 318). L'éditeur part avec elle parce qu'un éditeur écrit deux fois est un éditeur qui **diverge** — c'est la leçon n°66 en préventif | **L** |
| **8.2** | **Symétrie — modes complets** | Quadrant (4), Radial 8 segments, toggle **Rotational** (réflexion + rotation), axe déplaçable et pivotable, symétrie en biais | Extension **paramétrique** de 8.1 : même émetteur, `N` et la liste des matrices changent. Risque quasi nul une fois 8.1 prouvée | S |
| **8.3** | **Grille 2D + isométrique + Adaptive Bullets** | Trois consommateurs du socle 8.1 ; taille de grille, rotation, position ; **règle de décades** (§4 Décision D) — la seule vraie conception ici, et elle est propre au canvas infini | Coût marginal presque nul une fois le socle posé ; c'est ce qui rend le socle rentable | M |
| **8.4** | **Perspective 1-3 points** | Poser un point de fuite en tapant, glisser les nœuds, sélectionner + supprimer ; ligne d'horizon ; faisceau rendu par le socle | Géométrie différente (faisceau convergent, points hors écran, point à l'infini) : elle mérite sa tranche et elle ne bloque personne | M |
| **8.5** | **Drawing Assist** | Snap **à l'ingestion** (§4 Décision C), **par calque** (drapeau + badge « Assisted » dans le panneau), verrouillage d'axe après ~8 px, réactivation du dernier guide utilisé | La seule tranche qui touche le chemin pointeur→pixel. Elle passe **après** 8.3/8.4 : sans guide, il n'y a rien à quoi caler | **L** |
| **8.6** | **QuickShape — parité** | Poly-ligne, triangle, quadrilatère, arc ; contrainte au 2ᵉ doigt (carré / cercle / équilatéral) ; rotation par crans de 15° ; mode **Edit Shape** à nœuds | Indépendante de tout le reste, donc **larguable sans dette**. Ferme un écart de parité mesuré (2 formes sur 6) | M |
| **8.7** | **Texte — l'outil, la boîte, le style, les polices** | Saisie clavier, boîte redimensionnable à nœuds avec retour à la ligne, panneau Edit Style 4 sections, 6 curseurs Design, alignements, majuscules, souligné ; polices **embarquées** + import `FontFace` ; **rendu en CONTOUR** par le chemin de traits existant (§4 Décision E) | Livre du vrai texte, éditable, zoomable, **sans une seule primitive nouvelle** : chaque contour de glyphe devient un trait ordinaire et hérite du zoom, du LOD, des chunks, des tuiles, de la gomme, de la sélection, de l'export | **L** |
| **8.8** | ~~**Texte — glyphes PLEINS**~~ **→ REPORTÉE avec son chiffre** | Triangulation des contours avec trous (earcut) ; nouveau **genre de géométrie** dans l'enregistrement ; les 10 sites de `tessellateStroke(s.points, …)` ; persistance ; Rasterize | Le report est ce que cette ligne PRÉVOYAIT (« isolé exprès pour pouvoir être reporté avec son chiffre plutôt que bâclé »), et il a eu lieu après la 8.7 : **14 à 22 h**, dominées par les 12 sites qui doivent s'accorder sur un genre de géométrie nouveau, pas par le triangulateur (4-6 h, corpus de validation déjà au dépôt). Détail, risques par poste et **question de gate** : `docs/tests-vague8.md` § 8.8. Rasterize exclu même alors — cuire en pixels contredit le zoom infini | **XL** |
| **8.9** | **Grain « Texturized »** | Le seul grain à notre portée : échantillonnage d'une texture **en espace monde depuis `aPosition`**, sans UV, sans stamp — un ajout au shader de chunk et à l'aperçu vif | Ferme la part atteignable du mur n°1 pour un coût connu, et **nomme** ce qui reste dehors | M |

**Reportés avec leur raison chiffrée** (§5) : Shape Source, grain *Moving*,
Dual Brush et Combine Mode, Stamp Color Jitter, orientation verticale du texte,
Scribble, glyphes alternatifs OpenType, grain 3D.

## 3. L'argument d'ordre

Trois endroits où l'ordre n'est pas qu'une question de valeur décroissante.

### (a) Pourquoi le socle d'éditeur part AVEC la symétrie, et pas après

Le brief dit « symétrie d'abord », et c'est juste. Mais la symétrie de Procreate
n'est pas un interrupteur : c'est un des quatre modes d'un **écran d'édition de
guide** avec couleur, opacité, épaisseur, nœud bleu, nœud vert et Reset
(handbook §2 « Contrôles communs »). Livrer la symétrie avec son petit éditeur à
elle, puis livrer la grille avec le sien, c'est écrire deux fois le même
composant — et la leçon n°66 dit précisément ce qui arrive alors : **deux
constructeurs de la même chose, un drapeau ajouté au premier seulement, un
défaut qui se répare puis se défait tout seul.** Le socle coûte un `Graphics` et
un panneau ; l'écrire une fois est moins cher que de le réconcilier plus tard.

La valeur reste bien en tête : à la fin de 8.1, Reda dessine et le canvas lui
rend son geste en miroir, temps réel. C'est la promesse de la vague.

### (b) Pourquoi le Drawing Assist passe APRÈS les guides, et pas avec eux

Deux raisons, et la seconde est la vraie.

La première est triviale : sans grille, sans iso, sans perspective, un snap n'a
rien sur quoi projeter.

La seconde est une question de **preuve**. L'assist est la seule chose de cette
vague qui s'exécute dans `ingerer()`, jusqu'à 240 fois par seconde, sur le
chemin que la règle n°1 du projet protège. Si l'assist arrivait mêlé à la
livraison des guides, un défaut de sensation au gate serait **indécidable**
entre « le snap est mal réglé » et « le snap a abîmé le trait neutre » —
exactement la situation que la leçon n°81 dit d'éviter en instrumentant avant le
doute. Livré seul, sur des guides déjà validés, il se juge seul.

### (c) Pourquoi le texte est en fin de vague, et coupé en deux

Le texte est la seule chose de cette liste qui puisse ne pas rentrer. Le couper
en 8.7 (contour, aucune primitive nouvelle) et 8.8 (plein, nouvelle primitive)
sert exactement à ça : **si le marathon s'arrête entre les deux, ce qui est
livré est cohérent et utilisable**, pas un demi-sous-système. C'est la règle du
prompt de reprise (« un chantier découvert > 2 h se DÉCOUPE ou se REPORTE avec
chiffre, jamais bâclé ») appliquée au cadrage plutôt qu'à la découverte.

## 4. Les décisions de conception (tranchées DANS le plan)

### Décision A — la symétrie émet N TRAITS SÉPARÉS, pas un trait multi-brins

C'est la décision de fond de la vague. Les deux options :

**(i) Un enregistrement multi-brins** — un `StrokeRec` portant N matrices.
Séduisant : un enregistrement au lieu de huit, une entrée d'historique
naturelle, un `order` unique.

**(ii) N enregistrements ordinaires** — chaque réplique est un trait comme les
autres, les N `add` empaquetés dans un `batch` (le type existe déjà,
`history.ts:54`).

**Retenu : (ii).** Trois raisons mesurables, pas une préférence.

1. **Tout le moteur marche déjà.** Gomme, lasso, découpe différée, transform 3E,
   fusion de calques, persistance, tuiles, export : chacun de ces sous-systèmes
   sait traiter un `StrokeRec`. Un enregistrement multi-brins leur demanderait à
   tous une branche — et le comparatif chiffre déjà à 10 le nombre de sites qui
   re-tessellisent depuis `s.points` (§5 Mur n°2).
2. **La bbox d'encre tuerait le culling.** La leçon n°45 a coûté un bug de fond
   (« le bleu disparaît au zoom ») pour arriver au culling par bbox d'**encre
   réelle**. Un trait multi-brins en symétrie radiale a une bbox qui couvre
   toute la figure : les huit brins seraient montés dès qu'un seul est visible.
3. **C'est la sémantique de Procreate.** Une réplique de symétrie y est de la
   peinture, pas un objet lié : gommer un côté ne gomme pas l'autre. L'option
   (i) imposerait le comportement inverse, et il faudrait ensuite le défaire.

**Ce que (ii) coûte, et qu'il faut MESURER** : au lâcher, `endStroke` fait N
fois `mountStroke` + `tiles.invalidate` + `index.insert` + `persist.markDirty`.
En radial 8, c'est 8× le travail de finalisation **à l'instant précis où la main
se lève** — l'instant le plus sensible du geste. Le moteur tient 1 M de traits
(tranche D), donc le volume n'est pas le sujet ; **la latence du lâcher l'est**.
Chiffre à produire au banc de 8.1 : coût du lâcher à N = 1, 2, 4, 8, sur
document vide et sur document à 100 000 traits.

**Aperçu vif** : N meshes partageant UNE géométrie (§0-C). Une tessellation par
frame quel que soit N, N matrices, N appels de dessin. Deux vérifications à
inscrire au banc :

- le ruban vif travaille en coordonnées **écran** avec transform identité
  (commentaire `main.ts:1069`) ; une réflexion définie dans le monde doit donc
  être composée `écran → monde → miroir → monde → écran`. La caméra ne bouge pas
  pendant une frame : c'est **une matrice constante par réplique et par frame**,
  calculée hors de la boucle de points.
- une réflexion a un **déterminant négatif** : elle inverse le sens de parcours
  des triangles. À vérifier explicitement que rien ne cull par face (et à le
  dire dans le banc, pas à le supposer).

**Ce qu'il ne faut PAS faire par excès de prudence** : baker le rayon des
répliques. Une isométrie conserve les longueurs d'arc, donc
`stepSimPressure(…, p.distance, …)` (`tessellate.ts:608`) et les rampes de
fuseau — qui ne dépendent que de `runningLength` et de `total` — rendent les
mêmes valeurs sur l'original et sur sa réplique. La leçon n°59 ne s'applique
donc pas ici : elle vise la **découpe**, qui change la longueur. À prouver au
banc quand même, avec la nuance : pour un axe **oblique**, la réflexion passe
par un cos/sin et le résultat n'est identique qu'à l'arrondi f32 près — la
comparaison se fait à tolérance, pas au bit, et le plan le dit d'avance plutôt
que de découvrir un « échec » au banc.

### Décision B — les guides sont un OVERLAY MONDE en espace écran, ni DOM ni scène

Trois options, et la troisième est déjà écrite dans le projet.

**DOM/SVG par-dessus le canvas — rejeté.** Un guide doit vivre au même zoom que
l'encre, c'est-à-dire jusqu'à ~10¹². Le DOM n'a pas accès à l'origine flottante
de `camera.ts` : il faudrait lui recalculer une position à chaque frame depuis
JavaScript, ce qui est exactement le travail du canvas, en plus lent et avec un
**second référentiel** — le motif que la leçon n°50 interdit.

**Géométrie dans la scène (un mesh dans le champ chunké) — rejeté.** Une grille
est infinie : la stocker comme géométrie oblige de toute façon à la régénérer
pour le rectangle visible. Et elle entrerait dans les chunks, les tuiles, le
LOD, la cuisson, l'export — toute la machinerie de l'**encre** — pour quelque
chose qui n'est pas de l'encre et qui ne doit surtout pas être exporté.

**Retenu : le motif du lasso** (§0-E). La **définition** du guide vit en
coordonnées monde (origine, pas, rotation, points de fuite) ; à chaque frame on
projette et on n'émet que les lignes qui coupent le viewport, dans un `Graphics`
de l'`app.stage`. Coût borné par la **taille de l'écran**, jamais par le zoom ni
par la taille du document. Redessin conditionné au mouvement de la caméra ou du
guide — au repos, zéro travail.

Trois conséquences à inscrire :
- l'overlay se place **sous** `selGfx` et au-dessus du reste (`main.ts:1118`) ;
- il est **exclu de l'export** de la vague 7 (une ligne, mais qui doit être
  écrite : c'est un affichage, pas un pixel du document — même règle que le
  damier de transparence en 3B.2) ;
- l'état du guide est **persisté** (Procreate mémorise les réglages par canevas)
  et relu au chargement. La leçon n°80 s'applique mot pour mot : la famille de
  réglages se garde **aux deux étages** (un `Required<T>` que `tsc` exige de
  compléter, et un balayage qui NOMME le champ manquant à l'exécution), et
  l'aller-retour disque figure au banc avec les **deux** valeurs de chaque
  booléen.

### Décision C — le Drawing Assist s'insère ENTRE la stabilisation et la prédiction

Pas « dans `ingerer` » : **à cet endroit précis de `ingerer`**, et c'est une
leçon qui le dicte, pas un goût.

```
stabiliserPoint()  →  [ SNAP ]  →  avancerPrediction()  →  canalLargeur()
```

- **Après la stabilisation**, parce qu'un snap qui verrait le signal brut se
  battrait contre l'anti-tremblement : chacun corrigerait ce que l'autre vient
  de faire, sur deux références différentes. C'est la leçon n°77 (« un filtre ne
  se réfère qu'à sa propre sortie »).
- **Avant la prédiction**, parce que `avancerPrediction` extrapole le chemin que
  le ruban **suit réellement**. Nourrie du point d'avant snap, elle prolongerait
  une trajectoire que l'utilisateur ne voit pas, et le suffixe partirait de côté
  à chaque frame. C'est la même leçon n°77, dans son second volet (le rejet de
  `getPredictedEvents`, qui rendait des positions brutes).
- **Avant `canalLargeur`**, parce que la vitesse de la dynamique se lit sur la
  position que le trait occupe (`main.ts:1355-1358`) : un point projeté a une
  vitesse différente du point brut, et c'est la projetée qui est vraie.

**Le neutre est un COURT-CIRCUIT en tête, jamais un snap réglé à zéro** — leçon
n°76, celle qui a coûté un ulp sur tous les traits du projet à la tranche 4.4.
Concrètement : `if (assistNeutre()) return [px, py, canalLargeur(...)]` avant
toute géométrie, et une preuve d'empreinte bit-identique au banc, guides
éteints, sur un tracé témoin — la même preuve que la vague 4 a exigée pour la
pression, la stabilisation et le tilt.

**Sémantique du snap retenue** (celle du handbook, §7 : « comme une règle
invisible ») : projection **dure** sur une droite, pas une attraction molle.
La famille de directions est choisie **une fois** par geste, quand le tracé a
dépassé ~8 px écran depuis le posé, puis verrouillée jusqu'au lâcher. Sans ce
verrou, un tracé qui hésite près de la bissectrice de deux axes saute de l'un à
l'autre — un zigzag que l'utilisateur ne peut ni prévoir ni corriger. Portée :
**par calque** (drapeau + badge « Assisted » sur la rangée, cohérent avec les
indicateurs S/α de la 3B.2 et avec la règle UX de Reda).

### Décision D — la règle de DÉCADES : ce que Procreate n'a jamais eu à résoudre

Procreate a un canevas de taille fixe. Nous non. Une grille de pas *p* affichée
au zoom *z* a des lignes espacées de `p × z` pixels : à *z* petit, elles se
touchent et la grille devient un aplat gris ; à *z* grand, il reste une ligne
tous les trois écrans. **Une grille naïve est inutilisable partout sauf dans une
décade de zoom.**

Retenu, et c'est la seule vraie conception de la tranche 8.3 : la grille se
comporte comme une **règle graduée**. Le pas affiché est `p × 10^k`, avec *k*
choisi pour que l'espacement écran reste dans une plage lisible (viser ~24-160
px), et les subdivisions de la décade suivante **apparaissent en fondu** quand
elles franchissent le seuil bas. C'est structurellement le même raisonnement que
le continuum de LOD de la tranche D (`docs/moteur-millions.md` §5) : pas de
bascule brutale, un fondu court, et une densité perçue **constante** quel que
soit le zoom.

Deux notes d'honnêteté : (1) la grille **isométrique** subit la même règle sur
ses trois familles de lignes ; (2) la **perspective** y échappe — un faisceau
convergent n'a pas de pas, il a un nombre de rayons, qui lui est constant.

### Décision E — le texte est livré en CONTOUR d'abord, en PLEIN ensuite

Le mur du texte vectoriel est réel (§5 Mur n°2) mais il n'est pas où on
l'attend : ce n'est pas d'obtenir les contours de glyphe, c'est de **remplir**
un contour avec des trous.

Notre tessellateur (`tessellate.ts:645`) prend une **ligne centrale** et un
rayon, et produit des quads + des disques. Il ne sait pas remplir un polygone,
et il ne saura jamais remplir le contre-poinçon d'un « o ».

Mais un contour de glyphe **est** une polyligne fermée. Passée telle quelle dans
le chemin existant avec un rayon constant, elle donne du **texte en contour** —
qui n'est pas un pis-aller : c'est l'attribut **Outline** du panneau Attributes
de Procreate (handbook `text.md` §3), une fonction à part entière, très utilisée
en lettering. Et elle hérite gratuitement de **tout** : LOD au zoom, chunks,
tuiles, gomme, sélection, découpe, transform 3E, undo, persistance, export SVG
et PDF de la vague 7. Zéro sous-système nouveau.

Le plein (8.8) ajoute alors une seule chose — un triangulateur de polygone à
trous — et paie son vrai prix, chiffré au mur n°2.

**Bibliothèque** : `opentype.js` (MIT, lecture TTF/OTF, rend des chemins de
glyphe) pour 8.7, `earcut` (MIT, ~2 Ko) pour 8.8. Le projet n'a aujourd'hui que
**deux** dépendances d'exécution (`perfect-freehand`, `pixi.js`) : en ajouter
n'est pas neutre et se dit à Reda plutôt que de se glisser dans un commit.

**La contrainte non évidente, à dire avant de coder** : aucun navigateur
n'expose les contours d'une police **système** (c'est une protection contre le
fingerprinting). On ne peut vectoriser que les polices dont on possède le
**fichier**. Donc : un jeu de polices **embarquées** dans le dépôt (TTF/OTF ou
WOFF1 — `opentype.js` ne décompresse pas WOFF2 seul) plus l'import par
glisser-déposer, et **les polices système du Mac de Reda ne seront pas
disponibles en texte vectoriel**. Ce n'est ni un bug ni un manque de soin :
c'est la plateforme, et la règle UX de Reda veut que ça s'affiche dans l'UI
plutôt que de se deviner par une liste étrangement courte.

## 5. Les murs, nommés et chiffrés

Le brief demandait de **nommer** les murs, pas de les forcer. Les voici avec
leur mesure, pour qu'aucun ne soit re-découvert en plein chantier.

### Mur n°1 — grain, Shape Source, Dual Brush : notre encre n'a pas de texture

**La mesure.** `scratchUv` n'est jamais écrit (`tessellate.ts:111`, commentaire
d'origine) : tous les UV du projet valent zéro. Et le shader du champ chunké
(`chunks.ts:20-24`) n'a ni attribut UV, ni sampler : l'encre cuite est une
couleur par sommet. Il n'existe **aucune coordonnée de texture** dans le
pipeline d'encre, du tessellateur au pixel.

**Ce que ça coûte de l'ouvrir**, dans l'ordre : (1) écrire les UV dans le
tessellateur, sur le chemin chaud, pour chacun des `m × (JOIN_SEGMENTS + 1) +
4 × quads` sommets ; (2) ajouter `aUV` au format de sommet du chunk, plus son
buffer, plus le sampler dans le shader partagé (`chunks.ts:157-161`) ; (3) faire
la même chose dans le chemin des **tuiles raster** du champ lointain, sinon un
trait texturé change d'apparence en s'éloignant — exactement la leçon n°31
(« tuiles cuites au contenu mensonger ») ; (4) un **atlas**, sinon une texture
par brosse détruit le batch de dessin qui tient les 100 000 traits.

**Et le vrai mur est en dessous.** Une brosse Procreate est un **tampon répété
le long d'un chemin** (Shape × Grain × Stroke Path spacing). Notre trait est un
**ruban continu** de quads et de disques. Shape Source, grain *Moving*,
Stamp Color Jitter et Dual Brush Combine présupposent tous le tampon. Les
ajouter, ce n'est pas paramétrer notre tessellateur : c'est en écrire un
**second**, avec son propre LOD, sa propre densité au zoom, sa propre recuisson.
**C'est une vague, pas une tranche** — et elle n'a de sens qu'après (1)-(4).

**Ce qui EST à portée, et qui devient la tranche 8.9** : le grain
« Texturized » est, par définition du handbook (`brushes.md` l. 257), « une
texture fixe **derrière** le trait ». Fixe dans l'espace — donc échantillonnable
depuis `aPosition`, que le shader a déjà, **sans un seul UV**. C'est un ajout de
quelques lignes au fragment shader plus une texture tuilable. Le seul grain de
Procreate qui tombe naturellement dans notre architecture ; les autres n'y
tombent pas, et le plan le dit au lieu de le promettre.

### Mur n°2 — le texte PLEIN : dix sites, et un genre de géométrie nouveau

**La mesure.** `grep -rn "tessellateStroke(" src/` → **15 occurrences**, dont
**10 qui re-tessellisent depuis les points d'un enregistrement** : `main.ts`
lignes 257, 535, 2448, 2522, 2732, 2767, 3057, 3069, 4398, 5798. (Les cinq
autres : la définition, deux auto-tests de `tessellate.ts`, le ruban vif
`main.ts:5119`, l'aperçu du Brush Studio `brushstudio.ts:496`.)

C'est exactement la liste que la **leçon n°66** ordonne d'établir par grep
plutôt que de mémoire — la leçon écrite le jour où un bout de coupe net
redevenait arrondi tout seul, parce qu'un drapeau de géométrie manquait à un
seul de deux constructeurs. Un enregistrement dont la géométrie ne se dérive
plus d'une ligne centrale doit être reconnu par **les dix**, sous peine du même
symptôme : un texte correct au montage, redevenu faux au premier aller-retour de
zoom.

**S'y ajoutent** : la persistance (un genre nouveau dans un schéma qui stocke
des triplets *(x, y, largeur)*), l'aplatissement de Bézier dont la tolérance
dépend du zoom (donc le `detail` du LOD, mais pour des glyphes), et le
comportement de la gomme et de la découpe sur un remplissage — deux
sous-systèmes qui raisonnent aujourd'hui en polyligne.

**D'où la Décision E** : 8.7 livre du texte réel sans toucher aucun des dix
sites ; 8.8 les touche tous, en connaissance de cause.

> **CE QUE LA 8.7 A APPRIS SUR CE MUR (2026-07-31, après livraison).** Le compte
> tient : 12 appels à `tessellateStroke(` hors du tessellateur, dont 10 depuis
> les points d'un enregistrement. Mais la 8.7 a rendu le mur **plus bas qu'il
> n'était écrit** — les contours de glyphes, la mise en page et toute la
> plomberie existent désormais, et il ne reste que le REMPLISSAGE. Deux
> précisions à ne pas perdre : le corpus de validation du triangulateur est déjà
> dans le dépôt (1 150 polygones réels, 230 caractères × 5 faces, critère
> mesurable par l'aire) ; et **la leçon n°1 n'interdit pas earcut ici** — elle
> vise un contour de TRAIT, qui s'auto-intersecte, pas un contour de glyphe, qui
> est une courbe fermée simple avec trous par construction du format. La 8.8 est
> REPORTÉE avec son chiffre : `docs/tests-vague8.md` § 8.8.

### Mur n°3 — Kerning par paire et Baseline shift

Les six curseurs Design du handbook ne se valent pas. Size, Tracking, Leading et
Opacity sont des paramètres de mise en page. **Kerning par paire** (ajuster
l'espace entre deux lettres précises) et **Baseline shift** exigent un
positionnement **glyphe par glyphe** — ce que 8.7 fait déjà par construction
(chaque glyphe est son propre trait). Donc : disponibles en 8.7, contrairement à
ce que le comparatif (l. 317) laissait craindre. **Ce mur tombe** ; il est noté
parce que le comparatif l'annonçait et que le plan doit dire quand une
prévision était pessimiste.

### Mur n°4 — Apple Pencil Scribble, glyphes alternatifs, orientation verticale

Hors périmètre, sans regret : Scribble est une API iPadOS sans équivalent web ;
la sélection de glyphes alternatifs demande une UI de table OpenType ;
l'orientation verticale demande un moteur de mise en page CJK. Aucun des trois
n'est bloquant pour un usage de dessin.

### Mur n°5 — le coût du lâcher en symétrie radiale

Nommé ici pour qu'il soit **mesuré** en 8.1 et non découvert au gate : voir
Décision A, dernier paragraphe. Si le chiffre sort mauvais à N = 8 sur document
dense, la sortie n'est pas de renoncer à la symétrie radiale mais d'**étaler**
la finalisation des répliques sur les frames suivantes — le moteur sait déjà
faire ça (tout le travail différé de la tranche D est budgété par le temps). À
ne faire que si la mesure l'exige.

## 6. Règle UX de Reda, appliquée à cette vague

« Tout doit s'ouvrir, se fermer et se naviguer simplement ; jamais d'état sans
indicateur ni sortie. » Cette vague introduit **cinq états persistants** — c'est
plus que toutes les vagues précédentes réunies, et c'est le vrai risque
d'ergonomie ici. Ce que chaque tranche doit livrer :

| État | Son indicateur | Sa sortie |
|---|---|---|
| Un guide est actif | l'overlay lui-même **est** l'indicateur, et le bouton de la barre reste allumé | le même bouton, plus `Échap` |
| Le mode symétrie | l'axe est visible en permanence, pas seulement pendant l'édition | idem |
| Drawing Assist sur un calque | badge **« Assisted »** sur la rangée (comme S/α de la 3B.2) — **et un clic dessus le désactive**, comme les indicateurs existants | le badge, ou le menu de calque |
| Écran d'édition de guide ouvert | **Done / Cancel** explicites, et `Cancel` restaure vraiment l'état d'avant | les deux boutons, plus `Échap` |
| Boîte de texte en saisie | la boîte et son curseur | `Échap` valide et sort ; un clic hors de la boîte aussi |

Et la vérification que la leçon n°83 impose : l'état d'un indicateur se prouve
**au rendu** (couleur calculée, bascule mesurée dans les deux sens), jamais par
la présence d'une classe.

## 7. Protocole, par tranche

Inchangé et non négociable : `docs/protocole-modif.md` (auto-checklist des 6
classes → agent `hot-path-guard` **bloquant** avec le prompt-type du §4 → banc
de mesure du §5), un commit par tranche, message en français, et une section
ajoutée à `docs/tests-vague8.md` **à chaque** commit.

Trois exigences propres à cette vague, à mettre au banc de toute tranche qui les
concerne :

1. **Preuve de neutre bit-identique**, guides éteints, sur un tracé témoin — pour
   8.1, 8.2, 8.3, 8.4 et surtout 8.5 (leçon n°76).
2. **Banc de tracé avec DÉPART LENT** (leçon n°59) et **à pas de temps
   constant** (leçon n°77) : un banc à pas de distance constant rend la vitesse
   constante par construction et n'exerce aucun mécanisme dépendant de la
   vitesse — ce qui inclut le verrou d'axe de la Décision C.
3. **Point à cheval** (protocole `gate-etape`, né de la leçon n°45) : un trait
   qui traverse la frontière de deux cellules, guide actif et symétrie active,
   ne doit montrer ni couture ni doublon — et ses répliques non plus.
