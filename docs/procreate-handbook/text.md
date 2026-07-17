# Procreate Handbook — Section TEXTE (Text)

Analyse exhaustive pour préparer le clone web « Encre Infinie ».
Source : https://help.procreate.com/procreate/handbook/text/

Légende : **[DIRECT]** · **[ADAPTÉ]** · **[DIFFICILE]**

---

## 1. Vue d'ensemble (Overview)

- **URL** : https://help.procreate.com/procreate/handbook/text
- **Résumé** : Ajouter du texte et accéder à tous les outils typographiques dans un panneau unique. Trois sous-domaines.
- **Sous-sections & URLs exactes** :
  - Overview : `/text`
  - Interface and Basics : `/text/text-interface`
  - Edit Style : `/text/text-edit`
  - Fonts : `/text/text-fonts`
- **Points clés** : Edit Style = prévisu de police en temps réel + réglages (kerning, tracking, baseline…) via curseurs. Fonts = polices Procreate par défaut + polices système iOS + import de polices personnalisées (drag-and-drop).
- **Pour Encre Infinie** : **[ADAPTÉ]** Le texte web est natif (`<canvas>` `fillText`, ou éléments DOM édités puis rasterisés/vectorisés). L'enjeu = intégrer le texte comme calque vectoriel éditable dans un moteur de dessin.

---

## 2. Interface et bases (Interface and Basics)

- **URL** : https://help.procreate.com/procreate/handbook/text/text-interface
- **Résumé** : Ajout, édition et types de texte.

### Ajouter du texte
- **Actions > Add > Add Text**. Une **bounding box** libellée « Text » apparaît, dans la couleur active, police par défaut **Helvetica Neue**.

### Éditer le contenu
- Le mot « Text » est présélectionné pour remplacement. Saisie via clavier iOS ou **Apple Pencil Scribble**. La boîte s'agrandit automatiquement.
- **Double-taper** le texte = **Text Entry Companion** : alignement, sélection, copier, coller, changement de style.
- Taper le nom de police = **Edit Style Panel** (polices, style, design, attributs). Accessible aussi via le bouton **'Aa'** du clavier.
- **Pro Tip** : Scribbler le nom d'une police dans le champ Font Style la change automatiquement.

### Déplacer & redimensionner
- Glisser la bounding box active = repositionner. En mode **vectoriel**, le texte hors canevas n'est pas rogné.
- Glisser les **nœuds bleus** latéraux = ajuster la boîte (n'affecte pas la taille du texte, juste la forme ; boîte étroite = retour à la ligne).

### Texte vectoriel vs. rasterisé
- **Vector Text** (net, éditable) permet : re-saisie, changement de police/style/espacement/alignement, souligné, contour, capitalisation.
- **Vector ET Raster** permettent : déplacement, transformations uniformes, opacité, clipping/layer masks, groupement.
- **Raster Text seulement** : sélections, transformations libres, adjustments, fusion.
- Le calque vectoriel affiche une icône **'A'** dans la vignette et adopte le nom = contenu du texte (surchargé via Layer Options > Rename).
- **Rasteriser** : Layer Options > Rasterize.

### Images
- Bounding box « Text », nœuds bleus, icône 'A' de vignette, Text Entry Companion.

### Pour Encre Infinie
- **[ADAPTÉ]** Bounding box redimensionnable avec nœuds + retour ligne : implémentable via un layout de texte sur canvas (mesure `measureText` + wrapping) ou un overlay `contenteditable`.
- **[DIRECT]** Distinction vectoriel/rasterisé = garder le texte comme objet éditable jusqu'à « Rasterize » (aplatit en pixels/rubans). Modèle net à cloner.
- **[DIFFICILE]** Apple Pencil Scribble (reconnaissance d'écriture) = hors web ; se rabattre sur le clavier.

---

## 3. Éditer le style (Edit Style)

- **URL** : https://help.procreate.com/procreate/handbook/text/text-edit
- **Résumé** : Panneau à 4 sections (Font, Style, Design, Attributes). Accès : double-tap texte → nom de police.

### Font
- Choix du typeface ; défilement des polices installées, chaque nom affiché **dans sa propre police** (prévisu).

### Style
- Variantes selon la police : regular, italic, bold, ultralight, thin, black… (largeurs et graisses).

### Design (6 curseurs)
- **Size** : échelle de la police.
- **Kerning** : espacement entre **paires** de lettres (placer le curseur entre deux lettres pour voir l'effet).
- **Tracking** : espacement entre **toutes** les lettres d'un bloc (surligner pour voir).
- **Leading** : interligne (espacement des lignes).
- **Baseline** : position de la ligne de base invisible sur laquelle repose le texte.
- **Opacity** : transparence du texte.

### Attributes
- **Alignement de paragraphe** : gauche, centré, droite, justifié.
- **Underline** : souligné.
- **Outline** : convertit la police pleine en contour.
- **Orientation** : bascule horizontal / vertical.
- **Capitalization** : toggle (bas du panneau) pour tout en majuscules.
- Validation via **Done** / **Cancel**.

### Images
- Panneau Edit Style à 4 sections, curseurs Design, toggles Attributes.

### Pour Encre Infinie
- **[DIRECT]** Size, Tracking (letter-spacing CSS/canvas), Leading (line-height), Opacity, alignement, souligné, majuscules : tous natifs web.
- **[ADAPTÉ]** Kerning par paire (ajustement fin entre 2 lettres précises) : nécessite un moteur de rendu de texte caractère par caractère (positionnement manuel des glyphes). Baseline shift idem.
- **[ADAPTÉ]** Outline (texte en contour) = `strokeText` sans `fillText`, ou path SVG du glyphe. Orientation verticale = layout vertical (writing-mode / positionnement manuel).

---

## 4. Polices (Fonts)

- **URL** : https://help.procreate.com/procreate/handbook/text/text-fonts
- **Résumé** : Polices par défaut + système iOS + import.

### Polices par défaut (26 préinstallées, licences open-source, usage perso/commercial)
- **Typefaces** : Anton, Galgo, RL Madena, Sora, Space Grotesk, Azeret Mono, TroubleSide, Chillside, SS Soapy Hands, Bold Pixels, Player Sans Mono, Dot Gothic 16, Tecnica.
- **Multilingues** : Smiley Sans (chinois simplifié, latin, cyrillique, grec, kana) ; arabe (Alkalami, Mirza, Rubik) ; hindi (Alkatra, Poppins, Teko) ; japonais (Kazuki Reiwa, KN Yuanmo SC, Yusei Magic, Zen Antique, Daruma Drop One) ; thaï (Pridi).

### Polices système iOS
- « Procreate donne accès à toutes les polices d'iOS » (~100 selon la version).

### Parcourir
- Ajouter du texte → Edit Text → liste alphabétique, chaque nom affiché dans sa police.

### Importer (formats : TTC, TTF, OTF)
- **Edit Text** : Actions > Add > Add Text → Edit Style > Import Font.
- **Drag & Drop** : depuis Files en Split View.
- **Files app** : `On My iPad → Procreate → Fonts`.
- **AirDrop** : depuis un Mac via Finder.
- **Note** : dézipper les ZIP avant import.

### Gestion
- Les polices importées apparaissent immédiatement. Supprimer = retirer du dossier Procreate Fonts dans Files.

### Caractères alternatifs (glyphes)
- Pour les glyphes alternatifs : utiliser une app tierce (ou Font Book sur Mac), copier-coller dans le champ texte de Procreate.

### Images
- Icône app Procreate, geste de pointage, capture d'intégration Files.

### Pour Encre Infinie
- **[DIRECT]** Import de polices web = API `FontFace` + drag-drop de fichiers TTF/OTF/WOFF ; ajout dynamique au document.
- **[DIRECT]** Un jeu de polices par défaut embarquées (WOFF2) + fallback polices système.
- **[ADAPTÉ]** Glyphes alternatifs / OpenType features : `font-feature-settings` en CSS/canvas, mais UI de sélection de glyphes = travail supplémentaire.

---

## Top 10 à retenir pour le clone

1. **Texte comme objet vectoriel éditable** (police/style/espacement modifiables) jusqu'à un « Rasterize » explicite — modèle propre à cloner.
2. **Ajout via bounding box** redimensionnable avec nœuds latéraux + retour à la ligne auto quand la boîte rétrécit.
3. **Panneau Edit Style à 4 sections** (Font / Style / Design / Attributes) = patron d'UI clair.
4. **6 curseurs Design** : Size, Kerning, Tracking, Leading, Baseline, Opacity. Tracking/Leading/Size/Opacity sont natifs web ; Kerning-par-paire et Baseline-shift demandent un rendu glyphe par glyphe.
5. **Attributes** : alignement (gauche/centré/droite/justifié), souligné, contour (outline), orientation V/H, majuscules.
6. **Import de polices** via `FontFace` + drag-drop (TTF/OTF/WOFF) et un set par défaut embarqué.
7. **Vignette de calque avec icône 'A'** et nom auto = contenu du texte : signal visuel utile.
8. **Couleur active + police par défaut** appliquées à la création (comme Helvetica Neue chez Procreate).
9. **Outline text** = `strokeText`/path SVG ; feature à forte valeur pour le lettering.
10. **Apple Pencil Scribble hors périmètre web** : prévoir uniquement la saisie clavier (avec `contenteditable` overlay pour l'édition in-canvas).
