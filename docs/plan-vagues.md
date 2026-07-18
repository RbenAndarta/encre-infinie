# Plan de vagues — re-planifié d'après le handbook Procreate (2026-07-17)

> **2026-07-18** : cap V1 « parité Procreate » acté — voir
> `docs/comparatif-procreate.md` (tableau de parité feature par feature +
> ordre des vagues à jour). Ce fichier reste la vue d'ensemble d'origine.

> Source : `docs/procreate-handbook/` (12 sections, ~75 pages analysées,
> adaptabilité taguée DIRECT/ADAPTÉ/DIFFICILE) + `docs/moteur-millions.md`.
> Déjà en place : 4 brosses réglables (taille/opacité/pression/StreamLine/
> taper), sélecteur couleur Classic+hex+palettes+pipette, gomme, lasso,
> undo illimité (⌘Z + taps 2/3 doigts), QuickShape éditable (taille/aspect/
> rotation Shift), persistance IndexedDB, quadtree+tuiles, Thickness Lock.

## Chantier moteur (EN COURS — précède tout)

Chunks à couleur/opacité par sommet (tranche A.0 commitée), insertion
incrémentale, LOD par chunk, seam calques stubé. Bancs : `?seed=500000`
puis `?seed=1000000`. Point ressenti à trancher avec Reda : surligneur
sans AlphaFilter (léger assombrissement aux auto-recouvrements).

## Vague 3 — Calques & compositing *(débloquée par le moteur)*

FBO par calque ; panneau calques (vignettes live, visibilité + solo,
rename, duplicate, merge down, groupes) ; opacité par calque ; blend modes
prio : Normal → Multiply → Screen → Add → Overlay → Darken/Lighten (HSL en
second) ; Alpha Lock ; Clipping Mask ; **vraie gomme pixel** ; sélection
Primary/Secondary de calques ; Cut/Copy & Paste → nouveau calque.

## Vague 4 — Sensation & entrée pro

Sidebar latérale Taille/Opacité + Undo/Redo (appui long = rafale, ~250
états) ; **Pressure Graph** éditable (courbe pression, aussi en préférence
globale) ; Dynamics vitesse→taille/opacité ; stabilisation complète
(Motion Filtering en plus du StreamLine) ; raccourcis clavier complets
(B/E/S/V/L/C, `[`/`]` paliers 1/5/10 %, flèches nudge) ; QuickMenu radial
6 actions configurables ; mémoire de réglages par brosse (4 presets).

## Vague 5 — Couleurs avancées

Onglets Disc / Harmony (5 modes géométriques) / Value complets ; History
10 couleurs + Primary/Secondary ; snapping double-tap du Disc ; panneau
couleur flottant/détachable ; palettes vues Compact/Cards + noms (a11y).

## Vague 6 — Sélections & Transform pro

Sélection 4 modes (Freehand lever/reposer, Polygonal par taps, Rectangle,
Ellipse) + booléens Add/Remove/Invert ; hachures animées ; Feather ;
Save/Load de sélections ; Select Layer Contents. Transform : boîte à
nœuds (bleu scale / vert rotation), Freeform/Uniform/Distort (Warp mesh
plus tard), snapping bleu (calques) / jaune (canvas), magnétisme 15°,
Flip H/V, Rotate 45°, Fit to Screen, angle numérique.

## Vague 7 — Gallery, format natif & multi-pages

Écran Gallery (grille de projets, Stacks, select mode + actions en lot) ;
Custom Canvas (presets, dimensions, DPI) ; **format natif JSON vectoriel
export/import** (archive façon EP) ; import d'images en calque (drag-drop) ;
exports PNG/JPEG/SVG + **PDF multi-pages** ; Page Assist (page = calque,
background verrouillé) — fusionne avec les bookmarks/présentations EP.

## Vague 8 — Texte & guides de dessin

Texte vectoriel éditable (boîte redimensionnable, Edit Style 4 sections,
6 curseurs Design, alignements/outline, import FontFace) + Rasterize.
Guides : **Symétrie d'abord** (V/H/Quadrant/Radial — répliques temps réel,
idéal vectoriel), grilles 2D/iso, Perspective 1-3 points, Drawing Assist
par calque, éditeur de guide commun (couleur/opacité/épaisseur).

## Vague 9 — Adjustments *(exige le raster des calques)*

Non-destructif jusqu'au commit (Preview/Apply/Reset) ; corrections couleur
d'abord (HSB, Color Balance, Curves+histogramme, Gradient Map) ; puis
Bloom, Chromatic Aberration, Halftone, Glitch, Blur trio ; interaction
« glisser = valeur % » ; Liquify/Clone en phase ultérieure.

## Vague 10 — Thème Procreate & polish

UI 3 blocs (peinture haut-droite, sidebar, édition haut-gauche), thème
charbon + clair, accent bleu, mode gaucher ; gestes configurables avec
détection de conflits ; accessibilité (Color Cards, noms de couleurs) ;
time-lapse WebM (replay depuis l'historique) ; Canvas Information.

## Hors périmètre (documenté, non visé)

Wet Mix (fluides), grain « Moving », pointes-image raster complètes,
Materials/3D painting, Animation (ajoutés plus tard sur demande), Scribble,
widgets iPadOS, CMYK/ICC.
