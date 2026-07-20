# Comparatif Procreate ↔ Encre Infinie — plan de parité V1

> Décision de cap (Reda, 2026-07-18) : mêmes interfaces, mêmes outils,
> mêmes réglages, même design — recréés avec NOS assets (jamais ceux de
> Savage). Sources : `docs/procreate-handbook/` (12 sections analysées),
> `docs/procreate-handbook/photos/` (référence visuelle locale, hors
> dépôt), `docs/plan-vagues.md`, `docs/recherche-procreate.md`.
> Statuts : ✅ fait · 🔶 partiel · ⬜ à faire (vague indiquée).

## 1. Tableau de parité par zone Procreate

### Interface & gestes

| Feature Procreate | Encre Infinie | Vague |
|---|---|---|
| 3 blocs (peinture ↗, sidebar, édition ↖), artwork plein cadre | ✅ coquille livrée | — |
| Thème charbon + accent bleu | ✅ | — |
| Mode clair optionnel + sidebar gauche/droite + hauteur réglable | ⬜ | 10 |
| Sidebar : Taille / Modify (pipette) / Opacité | ✅ | — |
| Undo/Redo 250 états, maintien = rafale | ✅ (illimité + rafale) | — |
| Pinch zoom/rotate, quick-pinch-to-fit | 🔶 zoom/pan calibrés EP ; rotation canvas + fit à faire | 4 |
| Tap 2 doigts = undo / 3 doigts = redo / scrub 3 doigts = clear | 🔶 taps 2/3 doigts faits ; scrub-clear à faire | 4 |
| Tap 4 doigts = plein écran sans UI | ⬜ | 10 |
| QuickMenu radial 6 boutons, profils, 59 actions | ⬜ | 4 |
| Menu Copy/Paste flottant (6 actions) | ⬜ | 6 |
| Gesture Controls reconfigurables + détection de conflits | ⬜ | 10 |
| Raccourcis clavier complets (B/E/S/V/L/C, `[`/`]` paliers 1/5/10 %, X, flèches nudge, espace) | 🔶 B/E/S/V/L/C + p/b/t/h + 1-6 + ⌘Z faits | 4 |
| Accessibilité : Color Cards, noms de couleurs, Dynamic Type + VoiceOver/ARIA, Feedback Sounds, Tap Assistance, Single Touch Companion | ⬜ (élargie — oubli corrigé) | 10 |

### Brosses & Brush Studio

| Feature Procreate | Encre Infinie | Vague |
|---|---|---|
| Paint / Erase partageant une bibliothèque | 🔶 4 brosses + gomme, popover commun | 4 |
| Smudge (estompe) | ⬜ chantier pixel — option tardive documentée | (option) |
| Bibliothèque : sets, Recent/Pinned, recherche, import/export | ⬜ (nos 4 brosses → bibliothèque extensible) | 4 |
| Réglages par brosse : taille/opacité/pression/StreamLine/taper | ✅ | — |
| Mémoire 4 presets taille/opacité par brosse | ⬜ | 4 |
| **Brush Studio** 3 zones (attributs / curseurs / Drawing Pad live) | ⬜ | 4 |
| Stroke Path (Spacing, Jitter, Fall-off) | 🔶 échantillonnage ruban = équivalent ; à exposer | 4 |
| Stabilization / Motion Filtering / Expression | 🔶 StreamLine seul | 4 |
| Taper (pression/vitesse, début/fin) | 🔶 taper fixe par brosse | 4 |
| Pressure Graph (courbe éditable) + courbe globale | ⬜ | 4 |
| Dynamics (vitesse→taille/opacité, jitter) | ⬜ | 4 |
| **Color Dynamics** (jitter Teinte/Sat/Lum par stamp/trait, Color Pressure/Tilt) | ⬜ (oubli corrigé 2026-07-20) | 4 |
| Properties (bornes Max/Min des curseurs taille/opacité, Orient to Screen, aperçu stamp) | ⬜ (oubli corrigé) | 4 |
| Brush Cursor (contour de pointe au survol, None/Contrast/Active) | ⬜ (oubli corrigé) | 4 |
| Brush scaling (Dynamic / Relative canvas / Relative screen) + Rapid Undo Delay | ⬜ (oubli corrigé — cousins du Thickness Lock) | 4 |
| Tilt/azimuth du stylet (pointer events tiltX/Y — Wacom de Reda) | ⬜ (oubli corrigé) | 4 |
| About this Brush / Reset Brush (métadonnées + point de restauration) | ⬜ (oubli corrigé) | 4 |
| Rendering par trait : 6 modes (Light/Uniformed/Intense/Heavy Glaze, Uniform/Intense Blending) + Wet Edges, Burnt Edges, Alpha Threshold, Luminance | 🔶 sémantique glaze via calques ; par-trait à préciser | 4 |
| **Dual Brush** (2 brosses combinées, Combine Mode) | ⬜ (oubli corrigé) | 8+ |
| Shape + Grain (textures de pointe) | ⬜ Shape simple (rond/plat fait) ; grain « Texturized » | 8+ |
| Bibliothèque : formats .brush/.brushset (nôtres), lecture .abr à l'étude ; Recent (8) / Pinned | ⬜ précisé | 4 |
| Wet Mix, grain Moving, Materials 3D | ✖ hors périmètre (documenté) | — |

### Calques

| Feature Procreate | Encre Infinie | Vague |
|---|---|---|
| Panneau : vignettes live, +, visibilité, lettre de blend, actif bleu | ✅ | — |
| Popover blend : modes + curseur d'opacité | ✅ (N/M/É/A) | — |
| Réordonner (drag), renommer, supprimer | ✅ | — |
| Blend modes : les 4 groupes complets (Darken/Lighten/Contraste/Différence/Couleur — ~25 modes) | 🔶 Normal, Multiply, Screen, Add | 3B |
| Alpha Lock | ⬜ | 3B |
| Vraie gomme pixel (au sein du calque) | ⬜ (depth-trick prêt) | 3B |
| Dupliquer / Merge down / pincer pour fusionner | ⬜ | 3B |
| Solo visibility (press-hold) / Fill Layer / Clear | ⬜ | 3B |
| Clipping Mask | ✅ (3C) | — |
| Layer Mask (niveaux de gris, peignable) | ⬜ reporté avec justification : usage couvert à 90 % par Clipping+Alpha Lock ; exige un sous-système « encre de masque » | 6 |
| Primary + Secondary (⌘clic), opérations en lot | ✅ (3C) | — |
| **Groupes de calques** (dossiers repliables) + collage multi-calques → groupe | ⬜ EN COURS (tranche 3D, décision Reda 2026-07-20) | 3D |
| Combine Down (calque + dessous → groupe) | ⬜ (oubli corrigé — trivial une fois 3D en place) | 3D |
| Layer Lock (cadenas d'édition, distinct d'Alpha Lock) | ⬜ (oubli corrigé) | 3D |
| Invert (couleurs du calque en complémentaire) | ⬜ (oubli corrigé — shader de recoloration) | 9 |
| Layer Select (toucher le canvas) | ⬜ | 6 |
| Reference layer + ColorDrop borné | ⬜ (avec remplissage) | 5 |
| Background color / fond transparent | ✅ (3B.2) | — |
| Calque privé (hors exports) | ⬜ | 7 |

### Couleurs

| Feature Procreate | Encre Infinie | Vague |
|---|---|---|
| Classic (carré SL + teinte + hex) | ✅ | — |
| Palettes perso (localStorage), pipette | ✅ | — |
| Disc / Harmony (5 modes) / Value complets | ⬜ | 5 |
| History 10 couleurs + Primary/Secondary + X swap | ⬜ | 5 |
| ColorDrop (remplissage) + seuil, Recolor | ⬜ | 5 |
| SwatchDrop (glisser une swatch sur le canvas = remplir) | ⬜ (oubli corrigé) | 5 |
| Palette depuis photo / caméra / fichier (couleurs dominantes) | ⬜ (oubli corrigé) | 5 |
| Import/export de palettes (.swatches ; lecture .ASE/.ACO) | ⬜ (oubli corrigé) | 5 |
| Panneau flottant/détachable, Compact/Cards + noms | ⬜ | 5 |

### Sélections & Transform

| Feature Procreate | Encre Infinie | Vague |
|---|---|---|
| Freehand (lasso) + déplacement + suppression | ✅ (+ gomme transportée, écrêtage préservé — leçons 53-54) | — |
| 4 modes (Automatic, Freehand, Rectangle, Ellipse) + booléens Add/Remove/Invert | ⬜ | 6 |
| Hachures animées + Selection Mask Visibility (translucidité réglable) | ⬜ (visibilité = oubli corrigé) | 6 |
| Feather, Save/Load, Reload Previous (tap-hold), Select Layer Contents | ⬜ (Reload = oubli corrigé) | 6 |
| Color Fill de la sélection (toggle : sélectionner = remplir) | ⬜ (oubli corrigé) | 6 |
| Transform : poignées échelle + rotation, Flip H/V, Réinitialiser, crans Maj 15° | ⬜ EN CHANTIER (plan-transform-selection.md, tiré vers l'avant) | 3E |
| Transform avancé : Distort, Warp (+ Advanced Mesh, front/middle/back par nœud), snapping Distance/Velocity (bleu calques / jaune canvas), Rotate 45°, Fit, angle numérique | ⬜ | 6 |
| Interpolation (NN/Bilinéaire/Bicubique) | ✖ sans objet sur nos traits vectoriels ; à revoir avec l'import d'images (7) | 7 |

### Actions (⚙), Galerie, exports

| Feature Procreate | Encre Infinie | Vague |
|---|---|---|
| Galerie (grille, Stacks, sélection en lot, preview) | ⬜ | 7 |
| Custom Canvas (presets, dimensions, DPI, fond/transparent à la création) — adapté canvas infini | ⬜ | 7 |
| Insert file/photo + Take a photo (caméra) + drag-drop | ⬜ (caméra = oubli corrigé) | 7 |
| Exports : PNG/JPEG, PDF (qualité Good/Better/Best, multi-pages), format natif (archive JSON vectorielle) | ⬜ | 7 |
| Interop PSD (import/export) | ⬜ (oubli corrigé — à l'ÉTUDE : l'export rasterise nos calques, l'import crée des calques image) | 7+ |
| Partage de calques (PNG en lot, PDF pages) | ⬜ | 7 |
| Reference companion (fenêtre flottante Canvas/Image, pipette) — distinct du Reference layer | ⬜ (oubli corrigé) | 7 |
| Préférences : Drag-and-drop export (format préféré), Rapid Undo Delay, brush scaling | ⬜ (oubli corrigé) | 4/7 |
| Time-lapse (résolutions 1080p→4K, qualité, full vs 30 s) | ⬜ replay WebM depuis l'historique | 10 |
| Canvas Information | ⬜ | 10 |
| Crop & Resize, flip canvas | ⬜ | 7 |
| i18n (interface multilingue — Procreate : 19 langues) | ⬜ (oubli corrigé — FR d'abord, EN ensuite) | 10 |
| Animation (Assist, onion skin), 3D | ✖ hors périmètre (sur demande plus tard) | — |

### Texte, guides, Page Assist, Adjustments

| Feature Procreate | Encre Infinie | Vague |
|---|---|---|
| Texte vectoriel éditable + Edit Style (Font/Style/Design/Attributes) + import de polices | ⬜ | 8 |
| Guides : Symétrie (V/H/Quadrant/Radial) temps réel — Mirror ET Rotational distincts | ⬜ (précisé — idéal vectoriel, priorité de la vague) | 8 |
| Grille 2D, isométrique, Perspective 1-3 points, Drawing Assist par calque | ⬜ | 8 |
| Page Assist (page = calque, fond verrouillé, nav Next/Prev, Page Options dupliquer/supprimer) | ⬜ précisé — fusionné avec bookmarks/PDF | 7 |
| Adjustments couleur (HSB, Balance, Curves, Gradient Map) | ⬜ Preview/Apply/Reset non destructif | 9 |
| Adjustments : application Layer entier OU Pencil (peindre l'effet localement) | ⬜ (mode Pencil = oubli corrigé) | 9 |
| Blur (Gaussian/Motion/Perspective), Sharpen, Noise, Bloom, Glitch, Halftone, Chromatic Aberration | ⬜ | 9 |
| Liquify / Clone | ⬜ phase ultérieure de 9 | 9+ |

## 2. Les vagues, dans l'ordre

| Vague | Contenu | Sortie pour Reda |
|---|---|---|
| **3B — Calques Procreate (suite)** ✅ | gomme pixel, Alpha Lock, dupliquer/merge/Solo/Fill/Clear, 25 blends, fond de canvas | validée 2026-07-19 |
| **3C — Calques avancés** ✅ (gate) | Clipping Mask, Primary/Secondary + lots, Cut/Copy→calque, Fill Layer | gate en cours 2026-07-20 |
| **3D — Groupes (EN COURS)** | dossiers repliables (œil, drag, renommage), collage multi-calques → groupe, Combine Down, Layer Lock (cadenas) | le « calque composé » demandé par Reda |
| **3E — Transform de sélection** | poignées échelle/rotation, Flip H/V, crans 15°, Réinitialiser (plan-transform-selection.md) | transformer un dessin composé |
| **4 — Sensation & entrée pro** | Brush Studio (3 zones + Drawing Pad), Pressure Graph, Stabilization/Motion Filtering/Expression, Dynamics, taper pression, bibliothèque de brosses (sets, presets), QuickMenu radial, raccourcis complets, rotation canvas + fit, scrub-clear | la qualité de trait Procreate (tes flèches roses) |
| **5 — Couleurs avancées** | Disc/Harmony/Value, History + Primary/Secondary + X, ColorDrop + Reference layer, panneau détachable, Cards/noms | le système couleur complet |
| **6 — Sélections & Transform** | 4 modes + booléens + Feather + hachures, Transform Freeform/Uniform/Distort (puis Warp), snapping/magnétisme, menu Copy/Paste, Layer Select | manipulation pro |
| **7 — Galerie, format natif & exports** | Galerie (grille/Stacks), format natif vectoriel, import d'images, PNG/JPEG/PDF multi-pages, partage de calques, Page Assist, crop/resize | des œuvres qui entrent et sortent |
| **8 — Texte & guides** | Symétrie d'abord, grilles/perspective/Drawing Assist, texte vectoriel + polices ; premiers grains de brosse | outils de construction |
| **9 — Adjustments** | corrections couleur (HSB/Balance/Curves/Gradient Map) puis effets (Blur/Bloom/Halftone/Glitch/…), glisser = valeur %, Liquify ensuite | post-traitement |
| **10 — Polish & préférences** | mode clair, sidebar configurable, Gesture Controls + conflits, plein écran 4 doigts, accessibilité (Cards/noms/Dynamic Type), time-lapse, Canvas Information | la finition Procreate |

## 2bis. Derniers items (croisement handbook OFFICIEL en ligne, 2026-07-20)

Vérification d'exhaustivité contre help.procreate.com — couverture quasi
complète ; restaient ces items fins, désormais consignés :

| Item officiel | Décision | Vague |
|---|---|---|
| Actions > Help (Help Center, support, communauté, migration de brosses) | ⬜ adapté : panneau « Aide » (raccourcis, lien manuel, à-propos) | 10 |
| Apple Pencil Pro : Squeeze (geste générique) + Barrel Roll (entrée de brosse, Liquify) | 🔶 matériel Apple — équivalent Wacom : rotation « twist » des pointer events, en OPTION avec le tilt | 4+ |
| Advanced Settings (orientation mémorisée, fit options, simplified undos, permissions) | ⬜ versés aux préférences | 10 |
| Bibliothèque : format .brushlibrary, Brush Search (recherche globale), icône/emoji de set | ⬜ versés au chantier bibliothèque | 4 |
| Reference companion : FacePaint/vidéo, fond caméra | ✖ hors périmètre (webcam AR) — l'onglet Image reste | 7 |
| Gallery : renommer un Stack, rotation 2 doigts de l'aperçu | ⬜ versés à la vague Gallery | 7 |

## 3. Hors périmètre V1 (documenté, assumé)

Smudge/estompe (chantier pixel — option après la vague 4 si le ressenti le
réclame), Wet Mix, grain « Moving », Materials/peinture 3D, Animation,
Scribble/hover/squeeze Apple Pencil (matériel), widgets iPadOS, CMYK/ICC.

## 4. Déjà au-delà de Procreate

Canvas infini (zoom ×10^12, origine flottante), moteur vectoriel
« millions de traits » (500k/1M validés), undo illimité (vs 250),
Thickness Lock, QuickShape éditable taille/aspect/rotation au maintien.
