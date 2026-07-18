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
| Accessibilité : Color Cards, noms de couleurs, Dynamic Type | ⬜ | 10 |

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
| Rendering par trait : Glaze/accumulation vs Blending | 🔶 sémantique glaze via calques ; par-trait | 4 |
| Shape + Grain (textures de pointe) | ⬜ Shape simple (rond/plat fait) ; grain « Texturized » | 8+ |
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
| Clipping Mask / Layer Mask (niveaux de gris) | ⬜ | 3C |
| Primary + Secondary (swipe), opérations en lot, groupes | ⬜ | 3C |
| Layer Select (toucher le canvas) | ⬜ | 6 |
| Reference layer + ColorDrop borné | ⬜ (avec remplissage) | 5 |
| Background color / fond transparent | ⬜ | 3B |
| Calque privé (hors exports) | ⬜ | 7 |

### Couleurs

| Feature Procreate | Encre Infinie | Vague |
|---|---|---|
| Classic (carré SL + teinte + hex) | ✅ | — |
| Palettes perso (localStorage), pipette | ✅ | — |
| Disc / Harmony (5 modes) / Value complets | ⬜ | 5 |
| History 10 couleurs + Primary/Secondary + X swap | ⬜ | 5 |
| ColorDrop (remplissage) + seuil, Recolor | ⬜ | 5 |
| Panneau flottant/détachable, Compact/Cards + noms | ⬜ | 5 |

### Sélections & Transform

| Feature Procreate | Encre Infinie | Vague |
|---|---|---|
| Freehand (lasso) + déplacement + suppression | ✅ | — |
| 4 modes (Automatic, Freehand, Rectangle, Ellipse) + booléens | ⬜ | 6 |
| Hachures animées, Feather, Save/Load, Select Layer Contents | ⬜ | 6 |
| Transform : boîte à nœuds, Freeform/Uniform/Distort | ⬜ | 6 |
| Warp mesh | ⬜ | 6+ |
| Snapping (bleu calques / jaune canvas), magnétisme 15°, Flip, Rotate 45°, Fit | ⬜ | 6 |

### Actions (⚙), Galerie, exports

| Feature Procreate | Encre Infinie | Vague |
|---|---|---|
| Galerie (grille, Stacks, sélection en lot, preview) | ⬜ | 7 |
| Custom Canvas (presets, dimensions, DPI) — adapté canvas infini | ⬜ | 7 |
| Insert file/photo (import image en calque, drag-drop) | ⬜ | 7 |
| Exports : PNG/JPEG, PDF (multi-pages), format natif (archive) | ⬜ format natif JSON vectoriel | 7 |
| Partage de calques (PNG en lot, PDF pages) | ⬜ | 7 |
| Time-lapse (enregistrement + export) | ⬜ replay WebM depuis l'historique | 10 |
| Canvas Information | ⬜ | 10 |
| Crop & Resize, flip canvas | ⬜ | 7 |
| Animation (Assist, onion skin), 3D | ✖ hors périmètre (sur demande plus tard) | — |

### Texte, guides, Page Assist, Adjustments

| Feature Procreate | Encre Infinie | Vague |
|---|---|---|
| Texte vectoriel éditable + Edit Style (Font/Style/Design/Attributes) + import de polices | ⬜ | 8 |
| Guides : Symétrie (V/H/Quadrant/Radial) temps réel | ⬜ (idéal vectoriel — priorité de la vague) | 8 |
| Grille 2D, isométrique, Perspective 1-3 points, Drawing Assist par calque | ⬜ | 8 |
| Page Assist (page = calque, fond verrouillé) | ⬜ fusionné avec bookmarks/PDF | 7 |
| Adjustments couleur (HSB, Balance, Curves, Gradient Map) | ⬜ Preview/Apply/Reset non destructif | 9 |
| Blur (Gaussian/Motion/Perspective), Sharpen, Noise, Bloom, Glitch, Halftone, Chromatic Aberration | ⬜ | 9 |
| Liquify / Clone | ⬜ phase ultérieure de 9 | 9+ |

## 2. Les vagues, dans l'ordre

| Vague | Contenu | Sortie pour Reda |
|---|---|---|
| **3B — Calques Procreate (suite)** | vraie gomme pixel, Alpha Lock, dupliquer/merge down/pincer-fusionner, Solo, Fill/Clear, blends Overlay + Darken/Lighten puis groupes complets (HSL en second), fond de canvas | le panneau calques complet, au niveau Procreate |
| **3C — Calques avancés** | Clipping Mask, Layer Mask, Primary/Secondary + lots, groupes repliables | organisation pro des calques |
| **4 — Sensation & entrée pro** | Brush Studio (3 zones + Drawing Pad), Pressure Graph, Stabilization/Motion Filtering/Expression, Dynamics, taper pression, bibliothèque de brosses (sets, presets), QuickMenu radial, raccourcis complets, rotation canvas + fit, scrub-clear | la qualité de trait Procreate (tes flèches roses) |
| **5 — Couleurs avancées** | Disc/Harmony/Value, History + Primary/Secondary + X, ColorDrop + Reference layer, panneau détachable, Cards/noms | le système couleur complet |
| **6 — Sélections & Transform** | 4 modes + booléens + Feather + hachures, Transform Freeform/Uniform/Distort (puis Warp), snapping/magnétisme, menu Copy/Paste, Layer Select | manipulation pro |
| **7 — Galerie, format natif & exports** | Galerie (grille/Stacks), format natif vectoriel, import d'images, PNG/JPEG/PDF multi-pages, partage de calques, Page Assist, crop/resize | des œuvres qui entrent et sortent |
| **8 — Texte & guides** | Symétrie d'abord, grilles/perspective/Drawing Assist, texte vectoriel + polices ; premiers grains de brosse | outils de construction |
| **9 — Adjustments** | corrections couleur (HSB/Balance/Curves/Gradient Map) puis effets (Blur/Bloom/Halftone/Glitch/…), glisser = valeur %, Liquify ensuite | post-traitement |
| **10 — Polish & préférences** | mode clair, sidebar configurable, Gesture Controls + conflits, plein écran 4 doigts, accessibilité (Cards/noms/Dynamic Type), time-lapse, Canvas Information | la finition Procreate |

## 3. Hors périmètre V1 (documenté, assumé)

Smudge/estompe (chantier pixel — option après la vague 4 si le ressenti le
réclame), Wet Mix, grain « Moving », Materials/peinture 3D, Animation,
Scribble/hover/squeeze Apple Pencil (matériel), widgets iPadOS, CMYK/ICC.

## 4. Déjà au-delà de Procreate

Canvas infini (zoom ×10^12, origine flottante), moteur vectoriel
« millions de traits » (500k/1M validés), undo illimité (vs 250),
Thickness Lock, QuickShape éditable taille/aspect/rotation au maintien.
