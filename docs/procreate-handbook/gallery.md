# Procreate Handbook — Section « Gallery »

Analyse exhaustive pour le clone web **Encre Infinie**. Source : https://help.procreate.com/procreate/handbook/gallery (handbook version 5.4).

Légende « Pour Encre Infinie » : **[DIRECT]** transposable web · **[ADAPTÉ]** équivalent web nécessaire · **[DIFFICILE]** dépend du matériel/OS Apple.

---

## 0. Overview

**URL** : https://help.procreate.com/procreate/handbook/gallery — pas de redirection.

La Gallery est l'espace de gestion des œuvres. 5 sous-pages : Create (canvas presets/custom), Preview (plein écran + animation), Organize (Stacks), Import and Share, File Types. Liens support vers YouTube et contact.

---

## 1. Create

**URL** : https://help.procreate.com/procreate/handbook/gallery/gallery-create — pas de redirection.

### Résumé
Création de canvas via le bouton **`+`** en haut à droite de la Gallery : soit un **preset**, soit un **Custom Canvas** entièrement paramétrable (dimensions, DPI, profil colorimétrique, calques max, time-lapse, fond).

### Inventaire exhaustif

**Presets** : Screen Size · Square · 4K · A4 · 4×6 Photo · US Paper.

**Custom Canvas — réglages**
- **Dimensions** : Width × Height au pavé numérique. Min **1×1 px**, max **16K** (selon modèle d'iPad). Unités : mm, cm, pouces, **pixels**.
- **DPI** : réglable dans la même interface.
- **Color Profiles** : RGB (écran) / CMYK (impression) ; **17 profils préchargés** (dont Display P3 et Generic CMYK) ; import de profils custom.
- **Maximum Layers** : inversement proportionnel à la taille du canvas (plus grand = moins de calques) ; affiché dans l'interface.
- **Time-lapse** : résolution **1080p → 4K** ; qualité **Low → Lossless** ; option **HEVC** (fond transparent possible, requiert profil sRGB IEC61966-2.1).
- **Canvas Properties** : couleur de fond par défaut ; option masquer le fond.
- **Nom** : champ « Untitled Canvas » éditable clavier ou Scribble.

### Descriptions des illustrations
Icônes de gestes (main left-point, 1 doigt). Captures du menu New Canvas : presets en liste verticale, swipe pour éditer/supprimer.

### Pour Encre Infinie
- **Presets de canvas** (Screen, Square, A4, 4K…) **[DIRECT]** — simple à offrir ; pour un canvas « infini » vectoriel, les presets définissent surtout un cadre d'export.
- **Custom : dimensions + unités + DPI** **[DIRECT / ADAPTÉ]** — pertinent pour l'export raster ; en vectoriel infini, la taille = zone d'export/artboard.
- **Max Layers lié à la taille** **[DIFFICILE]** — contrainte mémoire iPad ; sur le web notre moteur vectoriel a d'autres limites (pas la même logique).
- **Color Profile au moment de la création** **[ADAPTÉ]** — voir Profiles ; sRGB par défaut suffit v1.
- **Time-lapse** **[ADAPTÉ]** — capture de l'historique de tracé rejouable ; feature « replay » séduisante mais non prioritaire.

---

## 2. Preview

**URL** : https://help.procreate.com/procreate/handbook/gallery/gallery-preview — pas de redirection.

### Résumé
Prévisualiser les œuvres en plein écran sans ouvrir le canvas, feuilleter une Stack/sélection, prévisualiser animations et modèles 3D.

### Inventaire exhaustif
- **Pinch to Preview** : pincer une œuvre vers l'extérieur = plein écran ; pincer vers l'intérieur = fermer ; tap = flèches de nav ; double-tap = ouvrir le canvas.
- **Hover to Preview** (Pencil, iPadOS 16.1+, iPad Pro 12.9" 6e/11" 4e) : miniature interactive — œuvres Procreate = time-lapse, Animation Assist = animation, 3D = turntable rotatif.
- **Selection-Based Preview** : toolbar > Select > choisir plusieurs (cercles) > Preview = feuilleter uniquement la sélection.
- **Navigation** : swipe gauche/droite dans la Gallery/Stack ; tap = afficher/masquer les flèches ; bords tappables sans flèches.
- **Ouvrir depuis Preview** : double-tap = charge le canvas.

### Descriptions des illustrations
Icônes mains : pinch-open, left-point, 1 doigt tap. Style photographique minimaliste.

### Pour Encre Infinie
- **Preview plein écran + feuilletage swipe** **[DIRECT]** — modal/lightbox web classique.
- **Pinch to preview / double-tap to open** **[ADAPTÉ]** — tactile direct ; desktop = clic pour ouvrir, hover pour agrandir.
- **Hover time-lapse/animation preview** **[ADAPTÉ]** — au survol souris on peut jouer une mini-animation/replay ; sympa mais optionnel.

---

## 3. Organize

**URL** : https://help.procreate.com/procreate/handbook/gallery/gallery-organize — pas de redirection.

### Résumé
Organisation par **Stacks** (piles de miniatures), plus actions individuelles et en lot (renommer, partager, dupliquer, supprimer, réarranger).

### Inventaire exhaustif

**Actions individuelles**
- **Swipe Left** sur une miniature → Share / Duplicate / Delete (suppression **définitive, irréversible**).
- **Rename** : tap le titre sous la miniature (défaut « Untitled Artwork »).
- **Rotate Preview** : pinch-and-rotate 2 doigts sur la miniature pour redresser l'aperçu.

**Opérations en lot**
- **Select Mode** : bouton Select ; coches bleues ; balayage léger du doigt = sélection rapide.
- Actions : Share, Duplicate, Delete, ou combiner en Stack.
- **Réarranger plusieurs** : tap-and-hold une œuvre puis taper les autres pour toutes les « prendre ».

**Stacks**
- **Créer** : sélectionner plusieurs + bouton Stack ; ou glisser une miniature sur une autre (devient bleue) et lâcher.
- **Ajouter à une Stack existante** : maintenir jusqu'à ce que la Stack « clignote bleu deux fois » puis déposer.
- **Retirer** : entrer dans la Stack, prendre l'œuvre, taper le bouton retour « < Stack » avec un autre doigt en déposant dans la Gallery.
- **Renommer** : tap le titre « Stack ».

**Réarrangement** : tap-and-hold n'importe quelle miniature, glisser, relâcher.

### Descriptions des illustrations
Miniatures façon « pile de calques » ; coches bleues en select mode ; démonstrations de drag-and-drop.

### Pour Encre Infinie
- **Stacks = dossiers/collections** **[ADAPTÉ]** — reproduire par dossiers ou groupes drag-and-drop dans une grille web.
- **Swipe left → Share/Duplicate/Delete** **[ADAPTÉ]** — sur desktop = menu contextuel / boutons au survol ; garder confirmation de suppression (irréversible).
- **Select mode + actions en lot** **[DIRECT]** — pattern web standard (checkboxes + toolbar).
- **Rename inline, drag-to-reorder** **[DIRECT]**.
- Priorité : une **grille de projets web** avec dossiers, renommage, multi-sélection, drag-and-drop.

---

## 4. Import and Share

**URL** : https://help.procreate.com/procreate/handbook/gallery/gallery-import-share — pas de redirection.

### Résumé
Import depuis Files/Photos (drag-and-drop possible), import PDF multi-pages (1 page = 1 calque + timeline), export/partage individuel ou en lot, drag-and-drop vers d'autres apps, intégrations iPadOS (AirDrop/AirPrint) et transfert macOS via Finder.

### Inventaire exhaustif

**Import**
- **Image** : Gallery > **Import** (Files) ou **Photo** (Photos) ; ou drag-and-drop (empiler plusieurs en tapant d'autres fichiers).
- **PDF** : via Files ; chaque page → **son propre calque** + apparaît sur une **timeline** ; Procreate **rasterise vecteurs et texte** ; fonds blancs → **transparents**.

**Share / Export**
- **Image seule** : swipe left la miniature > Share > format + destination.
- **Plusieurs** : Select mode > cocher (tick bleu) > bouton Share (haut droite) = export en lot.
- **Drag-and-drop export** : glisser vers une autre app ; type déterminé par l'app cible ; défaut .procreate ou PNG ; personnalisable en Advanced Settings.

**Destinations**
- iPadOS : AirDrop, AirPrint, apps tierces avec extensions de document.
- Files/Finder : iCloud Drive, « On My iPad », accès multi-appareils.
- macOS : USB via Finder (Catalina+) ; iPad dans Locations > onglet Files > dossier Procreate (Fonts, ACC, Inbox).

**Formats cités ici** : .procreate (natif), PNG (défaut alt), PDF (import seulement), sélection du format à l'export.

### Descriptions des illustrations
Miniatures gestuelles (left-point, 1 doigt) ; texte bleu pour les éléments interactifs ; logo Procreate.

### Pour Encre Infinie
- **Import image (PNG/JPG) par bouton + drag-and-drop** **[DIRECT]** — File API / drag-drop web natif.
- **Export PNG/SVG + partage** **[DIRECT]** — téléchargement / Web Share API.
- **Import PDF multi-pages → calques + timeline** **[ADAPTÉ]** — faisable (pdf.js) mais lourd ; en vectoriel on pourrait importer un PDF vectoriel sans rasteriser (avantage sur Procreate). Moyen terme.
- **Drag-and-drop export vers autre app** **[DIFFICILE]** — limité sur le web ; se contenter du download.
- Prioriser : **import image + export PNG/SVG + lien de partage**.

---

## 5. File Types

**URL** : https://help.procreate.com/procreate/handbook/gallery/gallery-file-types — pas de redirection.

### Résumé
12 formats d'import, export dans tous sauf HEIC + options spécialisées (APNG, PNG par calques). Le format natif .procreate apporte chargement rapide, stockage réduit, sauvegarde auto, time-lapse intégré.

### Inventaire exhaustif

**Import (12)** : .procreate (natif) · **PSD** (calques verrouillés, groupes, filtres, blend modes préservés) · JPEG · PNG (transparence) · TIFF · GIF (animé) · PDF · MP4 (frames → Animation Assist) · HEVC · HEIC · OBJ (3D) · USDZ (3D).

**Export** : tous les formats d'import **sauf HEIC**, plus :
- **Animated PNG (APNG)**.
- **Layered PNG** (chaque calque en PNG séparé).

**Vidéo** : l'import vidéo rend les frames dans Animation Assist, limité par la capacité de calques de l'iPad.

**Avantages du natif .procreate** : chargement plus rapide, stockage réduit, sauvegarde auto de la progression, données de replay time-lapse intégrées.

### Descriptions des illustrations
Aucune illustration dans cette page (doc purement technique).

### Pour Encre Infinie
- **PNG / JPEG / SVG** **[DIRECT]** — cœur import/export web.
- **Format natif propriétaire** (notre équivalent .procreate, ex. JSON vectoriel) **[DIRECT]** — essentiel : stocke les rubans/calques/undo, chargement rapide, autosave. Priorité haute.
- **PSD import/export** **[ADAPTÉ / DIFFICILE]** — précieux pour l'interop mais complexe (lib JS). Moyen/long terme.
- **APNG / GIF export** **[ADAPTÉ]** — pour l'animation, plus tard.
- **OBJ / USDZ (3D)** **[DIFFICILE]** — hors scope.
- **MP4 → frames** **[ADAPTÉ]** — hors scope v1.

---

## Notes UI / thème (transverse à la section)
- Gallery = **grille de miniatures** sur fond sombre, titres éditables sous chaque vignette.
- **Stacks** rendues comme des piles de miniatures (métaphore visuelle forte).
- Interactions par **gestes tactiles** (swipe, pinch, drag) et **texte bleu** pour l'interactif.
- Bouton **`+`** en haut à droite pour créer ; toolbar contextuelle (Select/Import/Photo/Share).
- Même langage visuel minimal/sombre que le reste de l'app.

---

## Top 10 à retenir pour le clone

1. **Écran Gallery = grille de projets** sur fond sombre, vignette + titre éditable, bouton `+` en haut à droite. Point d'entrée de l'app.
2. **Presets de canvas** (Screen, Square, A4, 4×6, US Paper, 4K) + **Custom Canvas** (dimensions, unités, DPI, fond).
3. **Format natif propriétaire** (JSON vectoriel : rubans + calques + undo + autosave) — pierre angulaire du stockage d'Encre Infinie.
4. **Stacks / dossiers** pour regrouper les projets, avec drag-and-drop et renommage.
5. **Select mode + actions en lot** (partager, dupliquer, supprimer, regrouper) — pattern web standard.
6. **Suppression définitive avec avertissement** — garder la confirmation.
7. **Import image (bouton + drag-and-drop)** via File API — priorité v1.
8. **Export PNG/SVG + partage** (download + Web Share API).
9. **Preview plein écran + feuilletage** (lightbox), double-clic pour ouvrir.
10. **Time-lapse / replay** du tracé (via l'historique) — feature « waouh » différenciante à garder en roadmap.
