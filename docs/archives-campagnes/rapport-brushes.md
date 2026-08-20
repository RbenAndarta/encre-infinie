# Brosses — état des lieux Procreate ↔ Encre Infinie, et plan d'ajout

Sources croisées : les 63 captures de `docs/procreate-handbook/photos/brushes/` (lues
image par image), `docs/procreate-handbook/brushes.md`, `docs/recherche-procreate.md`,
`docs/comparatif-procreate.md`, le code de `src/`, et le handbook officiel en ligne
(`help.procreate.com/procreate/handbook/brushes/*`, `procreate.com/insight/2025/brushes-brushes-brushes`).

Contrainte de nommage respectée dans tout le §C : aucun nom de brosse propriétaire
n'est repris. Les noms proposés sont neutres et français.

---

## A. Ce que Procreate propose

### A.1 La bibliothèque — une hiérarchie, pas une liste

Depuis la 5.4, deux bibliothèques livrées d'usine, et la hiérarchie est
**bibliothèque → set → brosse** (confirmé par les captures `brush-library/06`, `07`, `08`,
qui montrent l'app Fichiers d'iPadOS ouverte à côté : les bibliothèques sont de vrais
dossiers, les sets des sous-dossiers, les brosses des fichiers `.brush`).

- **Bibliothèque principale — 18 sets × 10 brosses = 180 brosses.** Sets lus à l'écran,
  dans l'ordre : Pencils, Pens, Inks, Markers, Pastels, Oils, Paints, Gouache,
  Watercolors, Charcoals, Basics, Lettering, Comics, Design, Grunge, Street Art,
  Digital, Creative. Plus un set virtuel **Recent** en tête.
- **Bibliothèque « Classic » — 17 à 18 sets**, l'héritage d'avant la 5.4 : Sketching,
  Drawing, Inking, Painting, Artistic, Calligraphy, Airbrushing, Textures, Abstract,
  Charcoals, Elements, Spraypaints, Materials, Vintage, Luminance, Industrial, Organic,
  Water.

Ce que la bibliothèque **fait**, au-delà de lister (captures 04, 09, 10 à 17, 20) :

| Fonction | Détail lu à l'écran |
|---|---|
| Créer | menu `+` → *Create new brush* (ouvre le Studio) / *Create new set* / *Import from Files* |
| Rechercher | champ de recherche → écran plein « Brush Search », résultats groupés par bibliothèque **et** par set (capture 11, recherche « Water » → 6 brosses + 2 sets) |
| Recent / Pin | set **Recent** limité à 8 brosses, boutons flottants *Find* / *Pin* / *Clear* (captures 12-13) |
| Multi-sélection | l'entête bascule de `+` à **Combine / Delete** (capture 13) |
| Réorganiser | glisser-déposer d'une brosse sur un autre set, qui se surligne avec un badge vert `+` (captures 16-17-20) |
| Menu par brosse | Rename, Duplicate, **Customize icon**, Share, Delete (capture 15) |
| Menu par bibliothèque | Rename, Share, Duplicate, Delete (capture 09) ; et sur le titre : Rename, Share, **Back to libraries** (capture 04) |
| Partage | `.brush` (une brosse), `.brushset` (un set), `.brushlibrary` (une bibliothèque), par glisser-déposer vers Fichiers (capture `brushes-share/03`) |

Point d'UI qui compte : **chaque brosse est représentée par un rendu de son propre trait**,
jamais par une icône générique. C'est ce qui rend une liste de 180 brosses lisible.

### A.2 Le Brush Studio — 14 onglets

Ordre exact, lu identique sur les 24 captures de `brush-studio-settings/` :

**Stroke path · Stabilization · Taper · Shape · Grain · Rendering · Wet Mix ·
Color dynamics · Dynamics · Apple Pencil · Properties · Materials · Preview ·
About this brush.**

Disposition : trois colonnes strictes — onglets (~19 % de la largeur) / réglages (~31 %) /
**Drawing Pad** live (~50 %). Fond quasi noir, un seul accent bleu pour l'actif,
`Cancel` en texte et `Done` en pastille orange en haut à droite. Chaque curseur affiche
sa valeur dans une pastille arrondie à droite, **cliquable** : elle ouvre un popover à
4 onglets — pavé numérique, courbe de **pression**, courbe de **tilt**, et *Barrel roll /
Relative to stroke* (captures `brush-studio/02`, `04`, `05`, `06`). Autrement dit,
n'importe quel réglage peut être piloté par la pression ou l'inclinaison, pas seulement
ceux de l'onglet Apple Pencil.

Réglages, onglet par onglet (valeurs relevées sur les captures) :

- **Stroke path** — Spacing (4 %), Spacing Jitter, Jitter Lateral (4 %), Jitter Linear (2 %),
  Fall off.
- **Stabilization** — StreamLine : Amount, Pressure · Stabilization : Amount ·
  Motion filtering : Amount, Expression.
- **Taper** — deux blocs symétriques **Pressure taper** et **Touch taper**, chacun avec un
  curseur double (longueur des deux fuseaux), *Link tip sizes*, Size, Opacity, Tip
  (« Sharp »…) ; le bloc pression ajoute *Pressure* et *Tip animation*. Puis
  *Taper properties* → *Classic taper*.
- **Shape** — Shape Source (image importable, bouton *Edit* → Shape Editor et sa
  bibliothèque de formes) · Input style : Touch only / Azimuth / *Azimuth and barrel roll*
  + *Relative to stroke* · Touch properties : Rotation · Shape properties : Scatter,
  Count, Count jitter, Randomized, Flip X, Flip Y · un **graphe circulaire de rondeur**
  (nœud vert = rotation, nœuds bleus = écrasement) avec Pressure Roundness,
  Tilt roundness, Roundness Vertical/Horizontal Jitter · Shape filtering :
  No / Classic / Improved.
- **Grain** — Grain Source (texture importable + *Grain Editor* avec Grain scale, Rotate,
  Border overlap, Mask hardness, Mirror overlap, Pyramid blending, *Auto repeat*) ·
  **Moving vs Texturized** · Movement, Scale, Zoom, Rotation, Depth, Depth minimum,
  Depth jitter, Offset jitter, Blend mode (« Subtract »), Brightness, Contrast ·
  Grain filtering · 3D grain behaviour.
- **Rendering** — six modes exclusifs : *Light Glaze, Uniformed Glaze, Intense Glaze,
  Heavy Glaze, Uniform Blending, Intense Blending*. Puis Flow, Wet edges, Burnt edges,
  Burnt edges mode, Blend mode, Luminance blending, Alpha Threshold, Threshold Amount,
  Classic Normal Combine mode.
- **Wet Mix** — Dilution, Charge, Attack, Pull, Grade, Blur, Blur jitter, Wetness jitter.
- **Color dynamics** — trois blocs de 5 curseurs (Hue, Saturation, Lightness, Darkness,
  Secondary color) : **Stamp color jitter** (par timbre) et **Stroke color jitter**
  (par trait) ; puis Color pressure, Color tilt, Color barrel roll (Hue, Saturation,
  Brightness, Secondary color chacun).
- **Dynamics** — Speed : Size, Opacity, Spacing · Jitter : Size, Opacity.
- **Apple Pencil** — graphe de **pression** à nœuds + Size, Opacity, Flow, Bleed ·
  graphe de **tilt** (angle affiché en degrés) + Opacity, Gradation, Bleed, Size,
  *Size compression* · Barrel roll : Size, Opacity, Bleed · **Cursor outline** :
  None / Contrast / Active color · Hover : Estimated pressure · **Hover fill** :
  None / Shape / All.
- **Properties** — Orient to screen, Smudge Pull, puis *Brush behavior* : Maximum size
  (209 % — donc au-delà de 100 %), Minimum size, Maximum opacity, Minimum opacity.
- **Materials** — Metallic (Amount, Source, Scale) et Roughness (idem), pour la peinture 3D.
- **Preview** — rendu de la vignette : *Use stamp preview*, Size, Pressure Minimum,
  Pressure Scale, Wet Mix, Tilt angle.
- **About this brush** — auteur, date, **signature manuscrite**, *Create new reset point*,
  *Reset brush* (avec la date du dernier point de restauration).

**Dual Brush** (captures dédiées) : on sélectionne deux brosses du même set, on tape
**Combine** ; le Studio affiche alors un bloc **Primary / Combine Mode / Secondary**, le
mode se choisissant parmi Multiply, Darken, Color Burn, Linear Burn, **Normal**, Lighten,
Color Dodge, Overlay, Hard Mix, Difference. Un tap sur *Secondary* propose **Uncombine**.

### A.3 Les deux faits techniques qui commandent tout le plan

1. **Procreate rend par TIMBRES, pas par ruban.** Une brosse est une *Shape* (le
   contour du timbre) contenant un *Grain* (la matière), et le tracé est échantillonné
   puis tamponné à intervalle `Spacing`. Spacing bas → les timbres fusionnent et on croit
   voir un trait plein ; Spacing haut → on voit la file de timbres. **C'est ce mécanisme
   discret qui rend possibles** Scatter, Count, Jitter, Roundness par timbre et Stamp
   color jitter : chacun module un timbre indépendamment. Aucun de ces réglages n'a de
   sens sur un outline vectoriel unique.
2. **Glaze vs Blending, c'est une question de compositing, pas d'apparence.** À opacité
   < 100 %, une brosse *glazed* pose une teinte **plate pour tout le trait** : repasser
   dix fois sur la même zone sans lever la pointe n'assombrit pas. Une brosse *blending*
   accumule à chaque timbre. Mécaniquement, glaze = le trait est composé **en une passe
   séparée** puis fusionné une seule fois ; blending = chaque timbre se compose
   directement sur le calque. Cette distinction est exactement le mur que notre projet a
   déjà rencontré et documenté (leçons 40-42, coutures de recouvrement du surligneur).

---

## B. Ce qu'Encre Infinie a déjà

Le Brush Studio du projet existe et compte **9 sections** (`src/brushstudio.ts:1111-1620`) :
Propriétés, Apple Pencil, Stabilisation, Effilage, Grain, Dynamique, Dynamique de couleur,
Forme, Gomme. Zéro second état : il lit/écrit le même modèle que la barre latérale, et le
bloc d'essai est un vrai canvas de test.

### Table de correspondance, réglage par réglage

| Procreate | Encre Infinie | Preuve |
|---|---|---|
| **Stroke path** — Spacing, Spacing Jitter | absent (sans objet : pas de timbres) | — |
| Jitter Lateral / Linear | absent | — |
| Fall off | absent (bute sur l'opacité par sommet) | note explicite `brushstudio.ts` §Effilage |
| **Stabilization** — StreamLine Amount | ✅ « Lissage » | `tools.ts:153` (`LISSAGE_DEF` 0→0,75), section Stabilisation |
| StreamLine Pressure | absent | — |
| Stabilization Amount | ✅ « Stabilisation » (moyenne glissante, élargie par la vitesse) | `src/stabilize.ts` |
| Motion filtering Amount / Expression | ✅ « Filtre de mouvement » + « Expression » | `src/stabilize.ts` |
| *(au-delà de Procreate)* | ✅ **Prédiction** (avance du ruban en ms, réglable, jamais persistée dans le trait) | `src/predict.ts` |
| **Taper** — longueurs début/fin | ✅ en **multiples de la taille**, pas en px | `tools.ts:225` (`TAPER_DEF` 0→3) |
| Tip (épaisseur résiduelle) | ✅ « Pointe » | `tools.ts:226` (`POINTE_DEF` 0→0,9), `tessellate.ts:38` |
| Link tip sizes | ✅ `taperLie` | `tools.ts:191-224` |
| Taper Opacity | ⛔ impossible en l'état — ruban à opacité unique | note dans la section Effilage |
| Touch taper séparé du Pressure taper | absent (un seul jeu) | — |
| Tip animation, Classic taper | absent | — |
| **Shape** — Shape Source, Scatter, Count, Flip, Randomized | absent | — |
| Roundness (graphe circulaire) | absent | — |
| Embout rond / plat | ✅ par brosse, **gomme comprise** | `tools.ts:191-224` (`tip`), `tessellate.ts:40` |
| **Grain** — Texturized | ✅ **implémenté**, procédural, 4 octaves, sans couture, prélevé en **espace monde** | `src/grain.ts` entier ; intensité par brosse `tools.ts:231` |
| Grain Moving, Grain Source importable, Depth jitter, Blend mode du grain | absent | — |
| **Rendering** — 6 modes glaze/blending | absent (opacité de trait = alpha simple) | — |
| Flow ≠ Opacity, Wet/Burnt edges, Alpha Threshold | absent | — |
| **Wet Mix** | ✖ hors périmètre assumé | `comparatif-procreate.md §1.3` |
| **Color dynamics** — Stroke color jitter (H/S/L/obscurité/secondaire) | ✅ 5 canaux par trait | `src/colordyn.ts` (`CANAUX`), section « Dynamique de couleur » |
| Color pressure → secondaire | ✅ mais par **moyenne du geste**, pas point par point | `colordyn.ts`, note explicite |
| Stamp color jitter, Color tilt, Color barrel roll | ⛔ demande une couleur par sommet | note dans la section |
| **Dynamics** — Speed → Size | ✅ curseur signé −100 → +100 % | `src/dynamics.ts` |
| Speed → Opacity, Speed → Spacing, Jitter Size/Opacity | ⛔ / absent | note dans la section Dynamique |
| **Apple Pencil** — Pressure Graph à nœuds | ✅ courbe éditable, ajout/suppression de poignées | `src/pressure.ts`, section Apple Pencil |
| Pressure → Size | ✅ | `tools.ts:106-121` (`thinning` par brosse) |
| Pressure → Opacity / Flow / Bleed | absent | — |
| Tilt Graph + Tilt → Size | ✅ amplitude + **seuil en degrés** | `src/tilt.ts`, `TILT_SEUIL_USINE` |
| Tilt → Opacity / Gradation / Bleed | ⛔ même mur | note dans la section |
| Cursor outline, Hover fill | absent sauf pour la gomme | `main.ts` (curseur de gomme seul) |
| **Properties** — Max/Min size, Max/Min opacity | 🔶 bornes **en dur par brosse**, non réglables | `tools.ts:123-128`, `OPACITE_DEF:147` |
| Orient to screen, Smudge Pull | absent (pas d'outil Estompe) | — |
| **Preview** | 🔶 la bibliothèque affiche un **emoji** | `tools.ts:124-127` (`label: '✒︎'…`), rendu `tools.ts:1142` |
| **About this brush** / Reset brush | 🔶 « Réinitialiser la brosse » existe (4.9) ; ni auteur, ni date, ni point de restauration | `defaultsFor` / `defaultsEraser` `tools.ts:243` |
| **Materials 3D** | ✖ hors périmètre | — |
| **Dual Brush** | absent | — |
| **Bibliothèque** biblio→set→brosse, Recent, Pin, recherche, renommer/dupliquer | absent — **4 brosses en dur** + la gomme | `tools.ts:123` (`Record<BrushKind, BrushDef>`) |
| Mémoire de réglages | ✅ **4 emplacements par brosse**, et ils retiennent **tout** le modèle (base + courbe + dynamique + stabilisation + tilt + couleur), persistés | `tools.ts:282-336` (`PRESETS_N`, `LS_PRESETS`) |
| Persistance du réglage **courant** | 🔶 **seul l'effilage** part sur disque | `tools.ts:264` (`LS_TAPER`), commentaire explicite |

### Ce que le moteur sait faire — et le seul endroit où il bloque

Le tessellateur produit un **ruban vectoriel plein** : quads + disques le long d'une
spline adaptative, avec rayon par point (pression bakée), fuseaux, embout rond ou plat,
et re-tessellation au zoom (LOD). C'est un outline unique par trait, pas une file de
timbres.

**Un fait de code qui change le diagnostic habituel** : la couleur est déjà une
**attribute par sommet** (`aColor`, `unorm8x4`, `src/chunks.ts:302`), et le grain occupe
une seconde attribute par sommet dont la composante `.y` est **explicitement laissée
libre pour un second paramètre de matière** (`src/chunks.ts` — commentaire de `grain`).
Donc « faire varier la couleur ou l'opacité le long du ruban » **n'est pas bloqué par le
format de sommet**. Le mur est ailleurs, et il est nommé : un ruban translucide qui se
recouvre lui-même double son alpha aux coutures (leçons 40-42). C'est très exactement le
problème que Procreate résout par ses modes *Glaze*.

Conséquence pour le plan : les cinq réglages que le Studio du projet déclare aujourd'hui
impossibles — vitesse → opacité, opacité d'effilage, inclinaison → opacité, Fall off, et
jitter de couleur par timbre — **ne sont pas cinq chantiers. C'est un seul**, et le
Studio le dit déjà mot pour mot (« Un seul chantier lèverait les quatre »).

---

## C. Le plan d'ajout, en trois horizons

### Horizon 1 — faisable maintenant, moteur inchangé : des brosses par presets

Aucune ligne de moteur. Une brosse nouvelle = une entrée de plus dans `BRUSHES`
(`tools.ts:123`) plus ses valeurs par défaut. Les leviers réellement disponibles
aujourd'hui sont : taille + bornes, opacité, pression on/off, coefficient `thinning`,
courbe de pression, lissage, stabilisation ×3, effilage début/fin/pointe/lien, embout
rond ou plat, grain, dynamique de vitesse, inclinaison (amplitude + seuil), et les
6 canaux de dynamique de couleur.

**⚠️ À faire AVANT d'ajouter la première brosse** — sinon chaque ajout est un bug
silencieux : `BrushKind` est une union figée, et cinq modules en tiennent une liste
**plate, non vérifiée par le compilateur** (`pressure.ts:76`, `dynamics.ts:42`,
`stabilize.ts:58`, `tilt.ts:74`, `colordyn.ts:85`). Une brosse ajoutée à l'union mais
oubliée dans ces listes compile, se dessine… et **perd ses réglages au rechargement**.
Le projet a déjà le remède en interne : le témoin `Record<Union, true>` de
`src/types.ts:36-37`. *Effort : ~1 tranche courte. Risque chemin chaud : nul.*

Douze brosses proposées, noms neutres, valeurs prêtes à poser :

| Nom | taille (min/déf/max) | pression | thinning | lissage | fuseau début/fin | pointe | embout | grain | vitesse→taille | tilt |
|---|---|---|---|---|---|---|---|---|---|---|
| **Crayon sec** | 1,5 / 4 / 14 | oui | 0,55 | 0,15 | 0,3 / 0,6 | 0,25 | rond | 0,55 | +0,15 | 0,4 |
| **Crayon gras** | 4 / 10 / 28 | oui | 0,75 | 0,20 | 0,4 / 0,8 | 0,35 | rond | 0,80 | +0,10 | 0,7 |
| **Fusain** | 8 / 20 / 60 | oui | 0,85 | 0,10 | 0,2 / 0,5 | 0,40 | plat | 1,00 | +0,25 | 0,9 |
| **Stylo bille** | 1 / 2,5 / 8 | oui | 0,25 | 0,35 | 0,2 / 0,4 | 0,15 | rond | 0,20 | 0 | 0 |
| **Plume d'encrage** | 2 / 6 / 20 | oui | 0,70 | 0,45 | 0,5 / 1,6 | 0 | rond | 0 | −0,20 | 0 |
| **Plume calligraphique** | 4 / 12 / 36 | oui | 0,60 | 0,65 | 1,2 / 2,4 | 0 | plat | 0 | 0 | 0,5 |
| **Trait monoligne** | 1 / 3 / 16 | **non** | — | 0,55 | 0 / 0 | 0 | rond | 0 | 0 | 0 |
| **Traceur technique** | 0,5 / 2 / 12 | **non** | — | 0,75 | 0 / 0 | 0 | rond | 0 | 0 | 0 |
| **Marqueur** | 8 / 18 / 50 | **non** | — | 0,30 | 0 / 0 | 0 | **plat** | 0,15 | 0 | 0 |
| **Feutre à pointe souple** | 3 / 9 / 30 | oui | 0,65 | 0,35 | 0,3 / 1,0 | 0,20 | rond | 0,10 | +0,20 | 0,3 |
| **Pinceau souple** | 4 / 14 / 48 | oui | 0,85 | 0,40 | 0,8 / 2,2 | 0 | rond | 0,10 | +0,30 | 0,6 |
| **Pinceau sec** | 6 / 16 / 44 | oui | 0,70 | 0,25 | 0,4 / 1,0 | 0,15 | plat | 0,85 | +0,35 | 0,5 |

Les quatre brosses actuelles restent telles quelles et deviennent, de fait, quatre entrées
de cette même table. *Effort : ~1 tranche pour la table + les libellés + les raccourcis ;
la valeur ressentie est immédiate.* *Risque chemin chaud : nul — ce sont des constantes
lues au posé, pas du travail par frame.*

**Deux compléments de la même famille, même horizon :**

- **Persister le réglage courant** (aujourd'hui seul l'effilage survit au rechargement,
  `tools.ts:264`). Régler douze brosses et tout perdre au reload rendrait l'horizon 1
  frustrant plutôt que plaisant. *~1 tranche, aucune touche au chemin chaud (écriture
  débouncée au repos, le module a déjà `reposReglages()`).*
- **Bornes Max/Min de taille et d'opacité réglables** (onglet Properties de Procreate).
  Elles existent déjà, mais en dur par brosse (`tools.ts:123-128`). *~1 tranche.*

### Horizon 2 — petit chantier, moteur toujours vectoriel

Classés du moins risqué au plus :

1. **Vignette d'aperçu rendue** à la place des emoji (`tools.ts:1142`). Le Studio dessine
   déjà un trait d'essai avec le vrai tessellateur dans un canvas 2D : c'est le même code,
   en 64×24 px et hors écran. Sans elle, une bibliothèque de 12 brosses est illisible —
   c'est la contrepartie obligée de l'horizon 1. *~1 tranche, hors chemin chaud (rendu à
   l'ouverture du popover, jamais par frame).*
2. **Jitter latéral et linéaire** (`Stroke path`). Contrairement au Spacing, ceux-là ne
   demandent pas de timbres : ils perturbent la **ligne centrale** avant tessellation.
   Un bruit déterministe indexé sur le rang du point, appliqué à la saisie comme
   `stabilize.ts` le fait déjà. *~1 tranche. Risque chemin chaud faible mais réel : c'est
   du travail par point ajouté — mesurer au banc, et garder le court-circuit à zéro
   (le grain a le même, `grain === 0` ne prélève rien).*
3. **La bibliothèque** : sets, Recent(8), Pin, recherche, renommer / dupliquer /
   supprimer, réordonner. C'est du modèle de données + du DOM, zéro moteur — mais le
   volume est réel, et la règle UX de Reda (jamais d'état sans indicateur ni sortie)
   s'applique à chaque popover. *~3 à 4 tranches. Risque chemin chaud : nul.*
4. **Saisie numérique par curseur** (le popover à pastille de Procreate), plus « remettre
   ce réglage au neutre ». *~1 tranche.*
5. **Contour de pointe** (Cursor outline : aucun / contrasté / couleur active). Le
   curseur de gomme existe déjà dans `main.ts` ; c'est sa généralisation. *~1 tranche.
   Attention : c'est du dessin par frame — le faire dans la couche d'overlay existante,
   pas dans le champ de chunks.*
6. **Rondeur de l'embout** (Pressure/Tilt Roundness). Le tessellateur pose des **disques**
   aux points ; un disque écrasé et orienté est une **ellipse**, ce qui donne la plume
   biseautée que la calligraphie réclame. C'est le seul item de cette liste qui touche la
   géométrie du ruban. *~2 tranches, garde bloquante obligatoire.*
7. **Dual Brush** — en version honnête pour notre moteur : **deux rubans tessellés depuis
   le même tracé**, avec des paramètres différents, empilés avec un mode de fusion. Ce
   n'est pas la mécanique de Procreate (qui combine deux formes de timbre) mais le
   résultat perçu est proche pour tout ce qui n'est pas texturé. *~2 tranches. Coût :
   double la géométrie du trait — à budgéter contre les 100 000 traits.*

### Horizon 3 — les vrais chantiers, à ne pas confondre entre eux

**3a — La passe de trait séparée (« glaze »).** C'est le chantier à haut rendement, et il
n'est *pas* le chantier texture. Rendre chaque trait translucide dans sa propre cible
avant de le composer une seule fois sur le calque, exactement comme Procreate le fait.

- Ce que ça débloque d'un coup : **Fall off**, **opacité d'effilage**, **vitesse →
  opacité**, **inclinaison → opacité**, **jitter de couleur le long du trait**, et les
  **6 modes Rendering** (glaze × 4 / blending × 2) — plus, en prime, la **gomme à opacité
  partielle** que la section Gomme du Studio déclare aujourd'hui impossible « en l'état ».
- Ce que ça coûte : une cible de rendu par trait translucide en cours de tracé, et une
  décision à la cuisson pour les traits déjà posés. Le format de sommet, lui, est déjà
  prêt (`aColor` par sommet, `aGrain.y` libre).
- Ce que ça risque : c'est **dans** le chemin chaud, sur le trait en cours. Une passe
  supplémentaire par frame de tracé sur une machine à 8 Go, c'est la règle n°1 qui est en
  jeu. À prototyper derrière un drapeau, mesuré au banc avant toute généralisation.
- *Effort : 3 à 5 tranches, dont une de conception écrite.*

**3b — Le rendu par timbres.** C'est le mur que `src/grain.ts` nomme déjà « mur n°1 » :
notre encre **n'a aucune coordonnée de texture**, et le champ chunké ne déclare ni
attribut UV ni sampler.

- Ce que ça débloque : Shape Source importable, Grain « Moving », Scatter, Count,
  Count jitter, Randomized, Spacing et Spacing jitter, Stamp color jitter, Flip X/Y —
  c'est-à-dire les familles Textures, Charcoals, Spraypaints, Organic, Elements de
  Procreate, qui n'existent que par les timbres.
- Ce que ça implique : écrire des UV **par sommet sur le chemin chaud**, les porter
  jusque dans les tuiles raster du champ lointain, et inventer un **atlas** pour ne pas
  casser le batch qui tient 100 000 traits. Plus, probablement, un mode de rendu
  alternatif à base de sprites plutôt que d'outline — donc deux moteurs à maintenir.
- *Effort : une vague entière, pas une tranche. À n'ouvrir qu'après un arbitrage explicite
  de Reda, et après 3a.*

**3c — Hors périmètre, assumé** : Wet Mix (advection de fluide dans un tampon pixel),
Materials 3D (métallique / rugosité), et le grain à l'échelle de l'écran plutôt qu'à
l'échelle du monde — ce dernier étant une divergence déjà consignée et à trancher au
ressenti, pas un manque.

---

## D. Les trois recommandations de démarrage

**1. Les douze brosses par presets — mais en commençant par la garde de complétude.**
Meilleur rapport plaisir/effort de tout le rapport : deux tranches, zéro risque moteur, et
Reda passe de 4 outils à 16 dès le prochain test. La garde typée sur les cinq listes de
`CLES` est le prérequis non négociable : sans elle, chaque brosse ajoutée perdra ses
réglages au rechargement, et le compilateur ne dira rien.

**2. La vignette rendue plus la persistance du réglage courant.** Ces deux-là ne sont pas
des « finitions » : sans vignette, douze brosses représentées par des emoji sont
indiscernables ; sans persistance, régler une brosse et recharger la page annule le
travail. Ce sont les deux choses qui font qu'une bibliothèque *se sent* comme une
bibliothèque. Deux tranches, hors chemin chaud.

**3. Ouvrir la conception de la passe de trait séparée (3a), en écrit, avant de coder.**
C'est le seul chantier qui débloque six cases d'un coup — dont la gomme partielle et les
modes glaze/blending — et c'est aussi le seul de ce rapport qui touche le chemin
pointeur→pixel. Il mérite le même traitement que `docs/moteur-millions.md` : un document
de conception, un arbitrage de Reda sur le compromis latence, puis un prototype derrière
un drapeau. **Ne pas le confondre avec le chantier texture (3b)**, qui est une vague
entière et qu'il ne faut pas ouvrir tant que 3a n'est pas mesuré.
