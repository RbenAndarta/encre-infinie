# Procreate Handbook — Actions

> Menu Actions (icône **clé à molette**, haut de barre) : hub central de configuration et d'outils, organisé en onglets.
> Sidebar : Overview, Interface, Add, Canvas, Share, 3D, Video, Preferences (Prefs), Help.
> **Note redirections/URLs** : les libellés de la sidebar diffèrent des slugs d'URL — Interface → `actions/actions-interface`, Add → `actions/actions-add`, Canvas → `actions/actions-canvas`, Share → `actions/actions-share`, 3D → `actions/3d`, Video → `actions/actions-video`, Preferences → `actions/actions-preferences`, Help → `actions/actions-help`.

---

## 1. Overview

- **URL** : https://help.procreate.com/procreate/handbook/actions
### Résumé
Le menu Actions donne un « contrôle total » sur Procreate. Huit catégories fonctionnelles : Interface (apparence/comportement), Add (import photos/texte/presse-papiers), Canvas (recadrer, redimensionner, retourner, Animation Assist, guides de dessin, infos techniques), Share (export multi-formats, calques en PDF, boucles animées), 3D (texture, peinture 3D, AR), Video (time-lapse), Preferences (interface, courbe de pression, gestes, second écran), Help (tutoriels, support).

---

## 2. Interface

- **URL** : https://help.procreate.com/procreate/handbook/actions/actions-interface
### Résumé
Le menu Actions s'ouvre via la **clé à molette** dans la barre du haut. Il contient six onglets-boutons en haut de l'interface, référencés par des points numérotés (1–6) avec icônes.

### Inventaire (onglets)
- **Add** : insérer fichier / photo / texte ; copier le canvas entier ; couper/copier/coller des sections.
- **Canvas** : infos canvas + édition rapide (crop, resize, flip) ; détails techniques ; création de guides ; activation Animation Assist.
- **Share** : export `.procreate`, JPG, TIFF, PSD, PDF, PNG (avec transparence) ; export calque-par-calque ; export PNG en lot ; GIF/PNG/MP4 animés.
- **Video** : enregistrement time-lapse ; aperçu et export pleine longueur ou 30 secondes.
- **Prefs** : apparence (Light/Dark), orientation des contrôles (gauche/droite), emplacement de la bibliothèque de brosses, visibilité du curseur, projection second écran, délai d'undo, visibilité du masque de sélection, réponse à la pression de l'Apple Pencil, connexion stylet ; panneau de personnalisation des gestes.
- **Help** : ressources support, site portfolio, vidéos, restauration d'achats, réglages avancés iPad, avis App Store.

### Images / illustrations
Interface avec **points de repère numérotés 1–6** correspondant à chaque onglet, chacun avec icône descriptive.

---

## 3. Add

- **URL** : https://help.procreate.com/procreate/handbook/actions/actions-add
### Résumé
Insertion de fichiers/photos/texte, calques privés, et opérations presse-papiers (couper/copier/coller).

### Inventaire exhaustif
**Insertion :**
- **Insert a file** (Actions → Add) : ouvre l'app Fichiers ; formats **PNG, JPEG, PSD** ; les PSD s'importent **aplatis** (pour préserver les calques PSD, passer par Gallery Import).
- **Insert a photo** : ouvre Photos ; formats JPEG, PNG, PSD (PSD aplati).
- **Take a photo** : active la caméra iPad ; la photo prise est prête pour le canvas.

**Calques privés (private layers)** : glisser les onglets vers la gauche pour révéler les boutons gris privés. Un calque privé **exclut l'image de référence des aperçus Galerie et des exports time-lapse** ; se comporte comme un calque normal sauf visibilité à l'export ; ne peut pas importer un PSD en calques.
- Variantes : Insert a private file, Insert a private photo, Take a private photo, **Paste private** (presse-papiers).

**Texte :**
- **Add text** (Actions → Add) : crée du **texte vectoriel éditable** ; glisser la boîte de texte pour la placer, taper directement.
- Toucher **Active Color** pour changer la couleur du texte.
- Bouton **Edit Style** : polices, outils de mise en forme, options d'édition.
- **Rasterize** : convertit le texte vectoriel en pixels pour appliquer des effets.

**Couper/Copier/Coller :**
- **Cut** : retire la sélection de l'œuvre et la met dans le presse-papiers.
- **Copy** : identique sans retrait.
- **Copy Canvas** : duplique tous les calques visibles en une image aplatie.
- **Paste** : dépose le contenu du presse-papiers sur le canvas courant ou un autre, compatible apps externes.
- Accès alternatif : QuickMenu ou geste « Copy Paste menu ».

### Images / illustrations
Captures des sous-menus Add ; onglets glissables révélant les boutons gris « private ».

---

## 4. Canvas

- **URL** : https://help.procreate.com/procreate/handbook/actions/actions-canvas
### Résumé
Modifications majeures du canvas : Crop & Resize, Animation Assist, Page Assist, Drawing Guide, Reference (compagnon), Flip, Canvas Information (métadonnées, dimensions, calques, profil couleur, vidéo, statistiques).

### Inventaire exhaustif
**Crop and Resize** (Actions → Canvas) : grille de recadrage.
- **Freeform Crop** : glisser les bords (un axe) ou les coins (deux axes).
- **Rotation Slider** : angle du canvas relatif à la zone de crop.
- **Aspect Lock** : bouton chaînon entre largeur/hauteur ; verrouille le ratio.
- **Numerical Input** : toucher les valeurs largeur/hauteur → clavier ; unités d'origine (pouces, mm…).
- **DPI** : impression standard **300 DPI min** ; écran **72–144 DPI**. Changer le DPI modifie les dimensions physiques mais pas les pixels.
- **Resample** : toggle qui engage Aspect Lock ; les valeurs définissent l'aire du canvas ; « peut créer des résultats inattendus » à l'agrandissement (interpolation bicubique).
- **Snapping** : accrochage auto aux bords, centres H/V et limites de l'œuvre.

**Animation Assist** (toggle) : Timeline visuelle, onion-skinning, Play/Pause, options avancées de motion graphics (détaillé dans la section Animation).

**Page Assist** (toggle) : carnet multi-pages, timeline visuelle, import PDF multi-pages, annotation (voir fichier page-assist.md).

**Drawing Guide** (toggle) : 2D Grid, Isometric, Perspective, Symmetry, Drawing Assist (accrochage), QuickShape.

**Reference (compagnon)** (toggle) : fenêtre flottante.
- Contrôles fenêtre : glisser la poignée haute pour déplacer, pinch-zoom/pan de l'image, coins bas pour redimensionner.
- **Canvas** : reprise live du canvas entier, zoom/pan, pipette.
- **Image** : importer une photo (alternative au Split View), zoom/pan/pipette.
- **Face / FacePaint** : nécessite caméra TrueDepth ou puce A12+ ; AR mappe le contenu du canvas sur le visage en temps réel ; 4 marqueurs de guide (yeux, nez, bouche).
  - Workflow : Gallery → Create → preset FacePaint (active le compagnon) ou Reference → bouton Face.
  - Supporte calques, blend modes, effets, Animation Assist.
  - Export **Photo** : compte à rebours 3s → JPG **3088×2320, 72 DPI** vers Photos.
  - Export **Video** : enregistre la fenêtre Reference → MP4 **1080p H264**.
  - **Camera Toggle** : fond blanc (couleur du Background Layer) ou flux caméra.
  - **Full Screen** : compagnon plein écran.

**Flip Canvas** : Horizontally / Vertically (aussi via QuickMenu) — révèle problèmes de composition/proportions.

**Canvas Information** :
- *About This Artwork* : Artwork Title (éditable), Profile Picture (caméra/Photos), Made by Name (éditable), Signature (Pencil/doigt + bouton clear), Date Created, Date Modified. Données intégrées dans le `.procreate`.
- *Dimensions* : largeur/hauteur en pixels, largeur/hauteur physiques (via DPI), DPI.
- *Layers* : Maximum layers (dépend du matériel), Layers used, Layers available, comptes Assisted/Clipping/Masks/Groups.
- *Color Profile* : profil courant (défini à la création, modifiable via Colors > Profiles).
- *Video Settings* : longueur, qualité, résolution, taille de fichier, codec du time-lapse.
- *Statistics* : Total strokes, Tracked time, Total file size (Mo).

### Images / illustrations
Captures : grille de crop avec bouton chaînon d'aspect ; fenêtre Reference flottante avec ses 3 boutons (Canvas/Image/Face) ; marqueurs AR sur un visage ; panneaux d'infos canvas.

---

## 5. Share

- **URL** : https://help.procreate.com/procreate/handbook/actions/actions-share
### Résumé
Export de l'œuvre (formats image), des calques (formats multi-pages/animés), et des modèles 3D, via le système de partage iPadOS.

### Inventaire exhaustif
**Share Image :**
- **`.procreate`** : format natif ; conserve calques, masques, effets, Canvas Information, données time-lapse. (Fichiers exportés en 5.3 non compatibles versions antérieures.)
- **PSD** : conserve calques, noms, opacité, visibilité, blend modes.
- **PDF** : qualité **Good / Better / Best** ; distribution numérique, imprimeurs, éditeurs.
- **JPEG** : lossy, aplati, petit fichier.
- **PNG** : lossless, aplati, transparence conservée.
- **TIFF** : aplati, qualité parfaite, workflows d'impression pro.

**Share Layers :**
- **PDF** : document multi-pages, un calque par page.
- **PNG** : fichiers PNG individuels dans un dossier.
- **Animated GIF / PNG / MP4 / HEVC** : chaque calque = une frame. GIF (web polyvalent), PNG (transparence), MP4 (petits fichiers).
- Note : seuls les calques **visibles** sont exportés.

**Share 3D :** Share Model (formats 3D) / Share Image (image ou vidéo) / Share Textures (formats aplatis 3D).

**Destinations** : système de partage iPadOS — AirDrop, AirPrint, Messages, Mail, Notes, autres apps.

### Images / illustrations
Listes de formats sous « Share Image » / « Share Layers » ; feuille de partage iPadOS.

---

## 6. 3D

- **URL** : https://help.procreate.com/procreate/handbook/actions/3d
### Résumé
Outils de peinture de modèles 3D (accessibles uniquement avec des fichiers **OBJ ou USDZ**) : dépliage 2D de texture, peinture à travers le maillage, éclairage/environnement, visualisation AR.

### Inventaire exhaustif
- **Show 2D Texture** (Actions → 3D → Edit 2D texture toggle) : déplie l'objet 3D en une **carte de texture 2D** plate ; peinture comme en 2D ; toggle 2D/3D.
- **Paint through mesh** (toggle) : les traits ignorent les maillages non sélectionnés (résout l'occlusion, accès aux zones difficiles).
- **Edit Lighting & Environment** : ouvre le **Lighting Studio** — plusieurs sources de lumière, teinte/saturation/intensité par lumière, éclairage d'environnement (pas de valeurs numériques).
- **View in AR** : place l'objet peint sur une surface plane détectée ; demande la permission caméra (une fois) ; utilise l'**éclairage ambiant de la caméra, pas le Lighting Studio** ; fermer avec X, retaper pour replacer ; export via l'icône Share (coin haut-droit).

### Images / illustrations
Captures : carte de texture 2D dépliée ; Lighting Studio ; objet 3D en AR posé sur une surface.

---

## 7. Video

- **URL** : https://help.procreate.com/procreate/handbook/actions/actions-video
### Résumé
Enregistrement time-lapse automatique du processus de création, avec relecture, gestion et export.

### Inventaire exhaustif
- **Enregistrement auto** : activé par défaut sur tout nouveau canvas, **1080p / Good Quality**. Non modifiable en cours de projet ; réglable avant de commencer.
- **Réglages personnalisés** : Gallery + → New Canvas → icône Custom Canvas (deux rectangles avec +) → réglages Time-lapse.
  - **Resolution** : de **1080p à 4K** pleine résolution.
  - **Quality** : Low (petit, partage) / Good (défaut) / Lossless (le plus lourd, sans perte).
  - **HEVC Compression** : toggle optionnel (off par défaut).
- **Time-lapse Replay** (Actions → Video) : lecture en boucle à **30 fps**, compteur de durée (haut-droit), scrubbing (glisser gauche/droite), pinch-zoom + pan pendant la lecture, bouton **Done**.
- **Time-lapse Recording** (toggle on/off) : la pause propose « Purge existing video » (suppression irréversible) ou « Don't Purge ».
- **Export Time-lapse video** : **Full-length** (durée variable complète) ou **30 Seconds** (compressé, priorise les premières frames de détail) ; via l'interface Fichiers iOS.
- **Désactivation globale** : Help → Advanced Settings → iPad Settings → Procreate → **Disable Time-lapse**.
- **Private Layers** : calques de référence exclus des vidéos exportées sans suppression.

### Images / illustrations
Icônes de geste « pointer un doigt » et captures d'UI ; écran de relecture avec compteur.

---

## 8. Preferences (Prefs)

- **URL** : https://help.procreate.com/procreate/handbook/actions/actions-preferences
### Résumé
Réglages d'apparence, de comportement, de pression/lissage, et de personnalisation complète des gestes.

### Inventaire exhaustif
**Apparence :**
- **Dark / Light Mode** : Dark = interface charcoal discrète (focus sur l'œuvre) ; Light = fort contraste en environnement lumineux.
- **Right/Left hand** : bascule la sidebar à gauche (défaut) ou à droite.
- **Brush scaling** : Dynamic (taille pixel constante quel que soit le zoom, défaut) / Relative to canvas / Relative to screen.
- **Project Canvas** : second écran (câble ou AirPlay) affichant le canvas plein écran sans interface.
- **Brush Cursor** : toggle on/off ; visibilité avancée « Show while hovering / while painting / both » ; style du contour : High contrast (niveaux de gris adaptatifs) / Active color / Per brush.
- **Size & Opacity Sidebar** : toggle de visibilité de la barre latérale (recommandé off si gestes hover).
- **Stockage iCloud des brosses** : iCloud Drive vs local (On My iPad) ; migration « All brushes » ou « New brushes only ».

**Pression et lissage :**
- **Stabilization & Motion Filtering** : lissage global des traits (utile pour tremblements).
- **App Pressure Sensitivity Curve** : graphe courbe, **jusqu'à 6 poignées** ; axe horizontal = pression d'entrée (gauche = réponse rapide au toucher léger, droite = presser plus fort), axe vertical = valeur de sortie (haut = 100% épaisseur/opacité, bas = minimum) ; reset à la diagonale.
- **Rapid Undo Delay** : slider **0 à 1,5 s** (délai avant activation de l'undo rapide par maintien deux doigts).
- **Selection Mask Visibility** : slider de transparence des hachures diagonales du masque de sélection.

**Gesture Controls (personnalisation) :**
- *Painting* : **Smudge** (convertit tout trait en estompe), **Erase** (convertit en gomme), **Assisted Drawing** (accrochage aux guides).
- *Advanced* : **Eyedropper** (tap Modify Button / double-tap Pencil / squeeze Pencil), **QuickShape** (défaut « Draw and Hold » ; squeeze Apple Pencil Pro pour formes parfaites), **QuickMenu** (menu radial, plusieurs déclencheurs, squeeze Pencil Pro).
- *Full-Screen* : 4 raccourcis on/off ; **Automatic** (interface auto-masquée au dessin, retour après délai réglable par slider).
- *Layer content* : **Clear Layer** (scrub à 3 doigts), **Copy & Paste** (plusieurs méthodes, menu persistant), **Layer Select** (touch-hold ou squeeze Pencil Pro ; pop-up si calques superposés).
- *Hover* (iPadOS 16.1+, iPad Pro 6e/11" 4e gen+, Apple Pencil 2/Pro) : pinch en hover = taille de brosse, glisser un doigt en hover = opacité.
- *General* : Disable Touch Actions, Disable Undo/Redo (tap 2 doigts / 3 doigts), Rotate with Pinch Zoom (défaut on), Enable 3D Painting with Finger, Rotate Liquify with Apple Pencil Pro (barrel roll).

**Glossaire des gestes :** Tap, Touch, Touch and Hold (~1 s), Apple Pencil, Apple Pencil Double-tap ; composés : Tap/Hold Modify Button, Modify Button + Pencil, Modify Button + Touch, Draw and Hold, Scrub (3 doigts), Three-finger Swipe, Four-finger Tap.

### Images / illustrations
Graphe de la courbe de pression avec poignées ; panneaux de gestes ; sliders (undo delay, mask visibility).

---

## 9. Help

- **URL** : https://help.procreate.com/procreate/handbook/actions/actions-help
### Résumé
Ressources d'aide, gestion des brosses migrées, packs 3D, et réglages avancés dans l'app Réglages iPad.

### Inventaire exhaustif
**Ressources :** Help Center (Handbook + articles), Support (formulaire vers l'équipe), Community Forum, Beginners Series (playlist YouTube).
**Gestion des brosses :** Repeat Brush Upgrade (relancer la migration des brosses vers le système de fichiers), Remove Brush Upgrade Backup (supprimer les sauvegardes héritées, irréversible), Send Error Reports (e-mail pré-rempli des logs).
**3D :** Download 3D Model Pack (modèles prêts à peindre).
**Advanced Settings (app Réglages iPad) :**
- Permissions : Photos, Bluetooth, caméra, Siri, stockage documents.
- **19 langues** : English, Arabic, French, German, Hindi, Indonesian, Italian, Japanese, Korean, Malay, Polish, Portuguese, Russian, Chinese (Simplified/Traditional), Spanish (Spain/Latin America), Thai, Turkish.
- Canvas : Canvas Orientation Memory, Fit Canvas Inside Interface, Disable Time-Lapse.
- Interaction : Simplified Undos (étapes d'un même mode = un seul undo), Maximum Speed Distance (seuil de vitesse des brosses réactives).
- Export : **Drag and Drop Export** (format préféré distinct pour Fichiers et pour Photos).

### Images / illustrations
Liens ressources, captures des Réglages iPad ; footer avec YouTube et handbooks Dreams/Pocket.

---

## Notes UI / thème (Actions)
- Menu **modal en pop-over** déclenché par la clé à molette ; onglets horizontaux en haut du pop-over.
- Thème charcoal, curseurs (sliders) bleus, toggles style iOS.
- Beaucoup de fonctions sont de simples **toggles** (Animation Assist, Page Assist, Drawing Guide, Reference, Recording…) : pattern « feature switch » très clonable.
- Points de repère numérotés dans la doc pour cartographier l'UI.

---

## Pour Encre Infinie

| Bloc Actions | Adaptabilité web | Intérêt |
|---|---|---|
| Add : Insert file/photo (PNG/JPEG) | **Direct** — `<input file>` / drag-drop, placer en calque | Élevé |
| Add : Take a photo | **Adapté** — `getUserMedia` webcam | Faible-moyen |
| Add : Texte vectoriel éditable + rasterize | **Adapté** — notre moteur est vectoriel, le texte s'y prête bien | Élevé |
| Cut/Copy/Paste/Copy Canvas | **Direct** — Clipboard API | Élevé |
| Canvas : Crop & Resize (grille, aspect lock, DPI, snapping) | **Adapté** — recadrage d'une zone/scène | Moyen-élevé |
| Canvas : Flip H/V | **Direct** — transform miroir | Élevé (révèle défauts de compo) |
| Canvas Information (métadonnées, stats, compteur de traits) | **Direct** — métadonnées projet | Moyen |
| Reference companion (fenêtre flottante Canvas/Image) | **Adapté** — panneau flottant, pipette | Moyen-élevé |
| FacePaint AR | **Difficile** — nécessite ARKit/TrueDepth | Faible (hors scope web) |
| Share : PNG/JPEG/PDF/SVG | **Direct** — export canvas ; SVG natif pour vectoriel | Élevé |
| Share Layers : GIF/MP4/PNG frames | **Adapté** — encodage côté client | Moyen |
| 3D (OBJ/USDZ, Lighting Studio, AR) | **Difficile** — hors périmètre 2D vectoriel | Faible |
| Video : time-lapse enregistrement/replay | **Adapté** — capture périodique du canvas → WebM | Élevé (feature « waouh ») |
| Preferences : Dark/Light, main G/D, courbe de pression, gestes | **Direct/Adapté** — panneau réglages ; pression via PointerEvent.pressure | Élevé |
| Aide/langues (i18n 19 langues) | **Direct** — i18n web | Moyen |

**Synthèse** : Actions est surtout de la **plomberie d'app** (import/export, préférences, gestes) — très clonable côté web. Les gros morceaux à écarter sont 3D et FacePaint AR. Le **time-lapse** et le **texte vectoriel** sont des candidats à forte valeur ajoutée pour Encre Infinie.

---

## Top 10 à retenir pour le clone
1. **Menu Actions = hub en pop-over** avec onglets horizontaux ; regrouper toutes les commandes globales ici plutôt que les éparpiller.
2. **Pattern « toggle feature »** omniprésent (Animation Assist, Page Assist, guides, reference, recording) — architecture de « modes » activables.
3. **Texte vectoriel éditable + rasterize à la demande** : parfait pour un moteur vectoriel comme le nôtre.
4. **Import** par `<input file>` + drag-drop (PNG/JPEG) plaçant l'image en calque ; **calques privés** exclus des exports (concept réutilisable).
5. **Export riche** : image aplatie (PNG/JPEG), PDF multi-pages, SVG vectoriel, et **calques → frames GIF/MP4**.
6. **Crop & Resize** avec verrou d'aspect (bouton chaînon), saisie numérique, snapping bords/centres, et notion de DPI.
7. **Flip H/V** rapide (via menu et QuickMenu) comme aide à la composition.
8. **Time-lapse** : capture périodique du canvas puis relecture 30 fps en boucle avec scrubbing — feature marketing forte, faisable en WebM.
9. **Préférences complètes** : Dark/Light, main gauche/droite, **courbe de pression éditable (6 poignées)**, délai d'undo (0–1,5 s), personnalisation fine des gestes.
10. **Canvas Information** (dimensions px/physiques, DPI, compteur de calques et de traits, temps suivi) comme panneau de métadonnées de projet.
