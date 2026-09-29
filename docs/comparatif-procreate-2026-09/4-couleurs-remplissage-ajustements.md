# Audit de parité Procreate — Couleurs, Remplissage, Dégradés, Ajustements

> Sources : `docs/procreate-handbook/colors.md`, `adjustments.md` (lus en entier). Croisé
> avec `docs/comparatif-procreate.md` §1.6/§1.11 (juillet — **largement périmé sur cette
> zone**, vérifié au code du 30/09). Preuves par `grep -n` + lecture ciblée de
> `src/palette.ts` (3040 lignes), `src/ajust.ts` (4111 lignes), `src/fx.ts` (1636 lignes),
> `src/main.ts` (extraits), `index.html`. Lecture seule, aucune édition.

## Résumé (10 lignes)

1. **Le comparatif de juillet est faux sur cette zone** : il notait Couleurs à moitié fait
   et Adjustments à 0 (« bouton disabled, rien n'existe »). Au 30/09, les deux sont
   massivement construits (vagues 5 et 9), sur `vague10-theme`.
2. **Couleurs** : panneau à 5 onglets complet (Disc/Classic/Harmony/Value/Palettes),
   Harmony 5 modes exacts, Value HSB+RGB+hex, 6 thèmes de canvas nommés, palettes
   multiples CRUD, pipette avec loupe à cercle scindé. Quasi-parité.
3. **Ajustements** : 11 des 13 effets Procreate sont livrés en shaders GPU non
   destructifs (HSB, Color Balance, Courbes, Gradient Map 8 presets, 3 flous, Netteté,
   Bruit, Bloom, Aberration chromatique, Halftone, Glitch), + un mode « Peindre le
   masque » qui dépasse le Pencil mode de Procreate (masque libre, pas juste
   pinceau-vs-calque).
4. **Manquent en Ajustements** : Liquify et Clone (aucune trace dans `ajust.ts`) — les
   deux effets à pipeline raster (displacement map / échantillonnage), déjà identifiés
   comme les plus coûteux par le handbook lui-même.
5. **Remplissage (ColorDrop/SwatchDrop) : absent, confirmé.** `fillLayer` (`main.ts:17016`)
   ne remplit que le CALQUE entier (respecte Alpha Lock), aucune détection de zone
   fermée. Confirmé encore manquant par l'atelier peintre du 29/09 (constat M2).
6. **Dégradés** : Gradient Map complet et fidèle (8 presets nommés identiques au
   handbook, 12 points max, LUT 256 niveaux par luminance). Procreate n'a pas d'« outil
   dégradé » de peinture — seulement Gradient Map en ajustement ; rien à combler ici.
7. **Bug en cours, dans cette zone exacte** : A34 (`docs/atelier/constats.md`) — le
   glissé de réglage écrit un rayon en unités MONDE non divisé par le zoom ; en zoom
   profond (×38), un flou réglé « à l'œil » dissout des dizaines de fois plus que prévu.
   Touche Flou, Bloom (Size), Flou de mouvement (Course). Pas encore corrigé.
8. Recolor (pipette + seuil de bavure de Procreate) n'a pas d'équivalent direct ; le
   plus proche est HSB en mode « Peindre », qui recolore par TRAIT et pas par flood
   pixel — une divergence de modèle plus qu'un manque.
9. Import/export de palettes (.swatches/.ASE/.ACO), palette depuis photo/caméra,
   Profiles Display P3/CMYK : tous absents, comme en juillet — non prioritaires (le
   handbook range lui-même CMYK en [DIFFICILE] web).
10. Priorité la plus rentable de cette zone : **ColorDrop en région vectorielle**
    (M2, demande d'artiste réelle et répétée) — voir section dédiée ci-dessous.

---

## 1. Couleurs

| Procreate (§) | Encre aujourd'hui | Preuve | Manque précis | P | Effort |
|---|---|---|---|---|---|
| Panneau 5 onglets Disc/Classic/Harmony/Value/Palettes (§1) | ✅ | `palette.ts:2110-2140` (`enregistrerVue` ×4) + `:2863-2868` (Palettes) | — | — | — |
| Active Color + Primary/Secondary + swap ⌥clic/X (§1) | ✅ | `palette.ts:980-996` (`carrePrimaire`/`carreSecondaire`, titres) | — | — | — |
| History 10 couleurs + Clear (§1) | ✅ | `palette.ts:1022-1033` (`histVider`), `:1294-1319` (capture à l'usage engagé) | — | — | — |
| Color Companion détachable/flottant (§1) | ✅ [ADAPTÉ] | `palette.ts:1007-1159` (`btnDetacher`, fenêtre flottante, dock) | poignée de déplacement libre non vérifiée en détail | P2 | S |
| Eyedropper : loupe cercle scindé, touch-hold, bascule calque/composite (§1) | ✅ [ADAPTÉ] | `main.ts:4696-5013` (loupe budgetée, régime direct/repos) ; bascule = `Shift` (`loupeCalque`, `main.ts:4825,17372,18075`) au lieu du 2ᵉ doigt | — | — | — |
| ColorDrop (glisser = remplir) + Threshold + Continue Filling (§1) | ⬜ | `main.ts:17016` `fillLayer` = calque entier, pas de frontière | tout — cf. section dédiée | **P0** | L |
| SwatchDrop (glisser une swatch sur le canvas) (§1) | ⬜ | idem, aucune cible drag-canvas trouvée | dépend de ColorDrop | P1 | S (une fois ColorDrop fait) |
| Recolor + Flood slider (§1) | ⬜ | aucune occurrence d'un remplacement par proximité de couleur | recolor interactif au pinceau ; le plus proche = Adjustments HSB « Peindre » (recolore par trait, pas par pixel) | P2 | M |
| Disc : anneau Hue + carré Sat/Bright, snapping double-tap (§2) | ✅ | `palette.ts:1743-1861` (anneau cuit), `:1847` (`dblclick` = valeurs pures) | zoom par pincement (tactile) non trouvé | P2 | S |
| Classic : carré S/B + 3 curseurs HSB (§3) | ✅ | `palette.ts:1560-1668` (`sv`, `curseurH/S/L`) — **le manque de juillet est comblé** | — | — | — |
| Harmony : 5 modes (Compl./Split/Analog./Triade/Tétrade) (§4) | ✅ | `palette.ts:1870-1876` (`HARMONIES`, écarts 180/150±/30±/120±/90-180-270) — **exactement les 5 modes et écarts du handbook** | — | — | — |
| Value : HSB 0-360/0-100, RGB 0-255, hex sync (§5) | ✅ | `palette.ts:2058-2108` (`vH/vS/vL/vR/vG/vB` + `chH..chB` + `hexValeur`) | — | — | — |
| Palettes : Compact/Cards, noms (donnés + approximatifs), CRUD, dupliquer, réordonner, palette active (§6) | ✅ | `palette.ts:2483-2864` (`btnNeuve`, `dupliquerPalette`, `supprimerPalette`, `renommerPalette`, `carteSwatch`, `nomApproximatif` L540) | — | — | — |
| Palette depuis Caméra/Fichier/Photo, import/export .swatches/.ASE/.ACO (§6) | ⬜ | aucune occurrence de `getUserMedia`, `.ase`, `.aco`, `.swatches` en import/export | extraction de couleurs dominantes + parsing de formats | P2 | M |
| 6 thèmes de canvas nommés (fond+palette+encre, jamais les traits) (EP, hors handbook mais dans le périmètre juillet) | ✅ | `palette.ts:417-461` (`THEMES`: Whiteboard/Carbon/Chill/Warm/Chalkboard/Blueprint) — **le meilleur ROI de juillet est livré** | — | — | — |
| Profiles : sRGB / Display P3 / CMYK (§7) | 🔶 / ⬜ / ✖ | aucune trace de `display-p3`/`colorSpace` dans `src/` ni `index.html` | P3 en option ; CMYK explicitement hors scope web (le handbook lui-même le dit) | P2 | S (P3) |

## 2. Remplissage (ColorDrop / pot de peinture / SwatchDrop)

| Procreate (§) | Encre aujourd'hui | Preuve | Manque précis | P | Effort |
|---|---|---|---|---|---|
| Remplissage de calque entier, Alpha Lock respecté | ✅ | `main.ts:17016` `fillLayer`, `:17008-17037` (Alpha Lock ne recolore que l'encre existante, message si calque vide) | — | — | — |
| ColorDrop : remplir une zone FERMÉE délimitée par des traits, glisser = poser | ⬜ | — | tout le mécanisme — demande d'artiste réelle (`docs/atelier/manques.md` M2, séance du 29/09 : « hachures au Marqueur » en contournement) | **P0** | L |
| Threshold (seuil de bavure, mémorisé, plafonné ~97,6 %) | ⬜ | — | dépend d'un ColorDrop à seuil (raster) — sans objet si la région se ferme sur la géométrie exacte des traits | P1 | S une fois ColorDrop L fait |
| Continue Filling (re-tap pour remplir d'autres zones) | ⬜ | — | trivial une fois ColorDrop posé (réarmer le même outil) | P2 | S |
| SwatchDrop (glisser une swatch de palette sur le canvas) | ⬜ | — | UI de drag depuis `palette.ts` vers le canvas — dépend de ColorDrop | P1 | S |

## 3. Dégradés

| Procreate (§) | Encre aujourd'hui | Preuve | Manque précis | P | Effort |
|---|---|---|---|---|---|
| Gradient Map : analyse highlights/midtones/shadows → dégradé | ✅ | `ajust.ts:889-907` (`mapperRgb`, luminance → LUT) | — | — | — |
| 8 presets (Mystic, Breeze, Instant, Venice, Blaze, Neon, Noir, Mocha) | ✅ | `ajust.ts:731-767` (`PRESETS`) — **noms identiques au handbook** | — | — | — |
| Color Points : ajouter (tap sur la bande), max 12, supprimer (touch-hold) | ✅ | `ajust.ts:714` (`DEGRADE_MAX = 12`), `:3527-3528` (refus au-delà, message nommé) | à vérifier au ressenti : le geste de suppression exact (touch-hold vs autre) | P2 | — |
| Dégradé personnalisé, gauche=shadows/droite=highlights | ✅ | `ajust.ts:819-868` (`construireLutDegrade`, maintien aux deux bouts) | — | — | — |
| « Outil dégradé » (peindre un dégradé directement sur le canvas) | ✖ N/A | — | **Procreate n'a pas cet outil non plus** — seulement Gradient Map en ajustement (confirmé dans `adjustments.md`) ; rien à combler, à ne pas construire par erreur de parité | — | — |

## 4. Ajustements

| Procreate (§) | Encre aujourd'hui | Preuve | Manque précis | P | Effort |
|---|---|---|---|---|---|
| Interface : Layer vs Pencil, glisser=%, Preview/Apply/Reset/Cancel | ✅ [ADAPTÉ] | `index.html:4974-5029` (`ajust-barre`, `ajust-actions`) ; « Peindre »/« Gomme »/« Inverser » masque (`ajust.ts:1888` `AjustSousMode`) **dépasse** le Pencil binaire de Procreate (masque libre peint/gommé/inversé, pas juste pinceau vs calque) | — | — | — |
| HSB (Hue/Sat/Bright, 3 curseurs) | ✅ | `ajust.ts:909-919` | — | — | — |
| Color Balance (3 axes appariés × Shadows/Midtones/Highlights) | ✅ | `ajust.ts:333-345, 921-943` (`poidsPlage`) | — | — | — |
| Curves (11 nœuds max, histogramme, canaux Gamma/R/V/B) | ✅ | `ajust.ts:449-460, 557-607, 967-985` (`construireLut`, histogramme dans `ajust-graphe`) | vérifier au ressenti le rendu de l'histogramme réel | P2 | — |
| Gradient Map | ✅ | voir §3 | — | — | — |
| Recolor (mentionné §Adjustments overview) | ⬜ | — | pas d'équivalent direct — cf. §1 | P2 | M |
| Gaussian Blur | ✅ | `ajust.ts:986-1016` ; pipeline pyramide GPU non destructif `fx.ts:1-54` | **A34** : rayon écrit en unités MONDE au glissé, non divisé par le zoom → en zoom profond le même geste flou beaucoup plus qu'à l'œil (`docs/atelier/constats.md` A34, non corrigé) | **P0** (bug bloquant zoom profond) | S |
| Motion Blur (Flou de mouvement) | ✅ | `ajust.ts:1017-1048` (Course/Direction, geste 2D) | même bug d'unité que A34 (Course) + A26 (consigne de geste 2D confuse, mineur UX) | P1 | S |
| Perspective Blur (Positional/Directional, disque foyer) | ✅ | `ajust.ts:1129-1147` (`foyerX/Y`, `directionnel`) | — | — | — |
| Sharpen | ✅ | `ajust.ts:1049-1066` | — | — | — |
| Noise (Clouds/Billows/Ridges, Scale/Octaves/Turbulence, Single/Multi/Additive) | ✅ | `ajust.ts:1067-1086` — **modes et sliders identiques au handbook** | — | — | — |
| Bloom (seuil, Transition, Size, Burn) | ✅ | `ajust.ts:1092-1102` | même bug d'unité que A34 (Size) | P1 | S |
| Chromatic Aberration (Perspective foyer + Displace) | ✅ | `ajust.ts:1109-1122` (Amount/Transition/Fall off/Displace/Blur via `angle`) | — | — | — |
| Halftone (Full Color/Screen Print/Newspaper) | ✅ | `ajust.ts:1148-1157` | — | — | — |
| Glitch (Artifact/Wave/Signal/Diverge, Zoom commun) | ✅ | `ajust.ts:1163-1176` — 4 types + paramètres identiques (Amount/Block Size/Frequency/Zoom) | — | — | — |
| Liquify (6 modes + Reconstruct) | ⬜ | aucune occurrence dans `ajust.ts`/`fx.ts` | tout — nécessite displacement map, identifié [Difficile] par le handbook lui-même | P2 | L |
| Clone (disque source, verrouillable) | ⬜ | idem | tout — échantillonnage raster source→dest | P2 | L |

---

## Remplissage sur canvas infini vectoriel — comment un ColorDrop pourrait marcher ici

Le moteur n'a pas de notion de « région fermée » : `strokes[]` est une liste de traits
indépendants (`types.ts`), sans topologie de faces. ColorDrop suppose l'inverse — une
zone bornée par des contours. Trois pistes, sans trancher :

**A. Flood pixel sur un rendu de la vue courante, puis vectorisation du contour.**
On rend le calque (ou la vue visible) dans une texture (le moteur le fait déjà pour les
tuiles du champ lointain, `layers.ts`), on fait un flood-fill classique sur ce raster
(`readPixels`, coût comparable à la loupe de pipette — déjà mesuré et budgété,
`main.ts:4756-4820`), puis on trace le contour obtenu (marching squares) et on le pose
comme UN nouveau trait fermé rempli. *Risque* : dépend de la résolution d'écran/zoom au
moment du clic — la même zone donnerait un contour différent selon le zoom, ce qui va à
l'encontre de « le dessin est indépendant du zoom » (règle du projet). À fort
grossissement, un flood pixel devient trivialement lent ou trivialement grossier selon
l'échelle choisie pour le rendu intermédiaire.

**B. Détection de zone sur la GÉOMÉTRIE des traits (booléens de chemins).** Construire
les faces fermées à partir des contours vectoriels qui se croisent (nécessite Clipper2
ou équivalent — déjà envisagé pour la vague 6 sélections, `docs/comparatif-procreate.md`
§1.7 arbitrage B). Le remplissage devient un vrai polygone vectoriel, stable à tout
zoom. *Risque* : lourd à construire (portage d'une bibliothèque de booléens de chemins,
gestion des trous, des intersections non planaires d'un dessin à main levée) ; ne
répond pas facilement à « la zone n'est fermée qu'à l'image, pas dans la géométrie »
(un trait presque mais pas tout à fait jointif, très courant à main levée).

**C. Hybride : détection raster POUR TROUVER le contour, geometrisation ensuite en
unités MONDE (pas écran).** Flood-fill sur un rendu à résolution fixe en unités de
dessin (comme le fait déjà le Bruit ou la Trame, `ajust.ts:1082,1157` : « en unités de
DESSIN, donc ça grandit avec le zoom ») plutôt qu'en pixels écran, pour que le résultat
soit stable au zoom. Le contour devient un trait vectoriel ordinaire une fois tracé.
C'est la voie qui respecte le mieux l'invariant « le dessin ne dépend pas du zoom
auquel on l'a fait » (déjà la doctrine du projet pour le Flou/Bloom/Bruit/Trame — et
précisément ce que le bug A34 rappelle d'appliquer partout).

En zoom profond (hiérarchie de nœuds `centerMost`, `docs/moteur-millions.md`), un flood
pixel devrait tourner par NŒUD local, jamais sur la racine (même classe d'erreur que
A1/A9 : « interroger l'index racine avec des unités de nœud » — leçon déjà payée deux
fois sur la gomme et le snapping). Aucune des trois pistes n'est gratuite ; toutes
dépendent d'un choix d'architecture (raster vs géométrie) qui recoupe directement
l'arbitrage B déjà ouvert pour la vague 6 (sélections/booléens) — les deux chantiers
gagneraient à être tranchés ensemble plutôt que deux fois.

---

*Rédigé le 2026-09-30, lecture seule. Fichier ≤ 300 lignes.*
