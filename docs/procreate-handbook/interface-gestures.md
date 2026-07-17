# Procreate Handbook — Section « Interface and Gestures »

Analyse exhaustive pour le clone web **Encre Infinie**. Source : https://help.procreate.com/procreate/handbook/interface-gestures (handbook version 5.4).

Légende « Pour Encre Infinie » :
- **[DIRECT]** = transposable tel quel sur le web / notre moteur WebGL par rubans
- **[ADAPTÉ]** = faisable mais nécessite un équivalent web (souris/clavier/pointeur, ou UI différente)
- **[DIFFICILE]** = dépend du matériel Apple (Pencil, hover, iPadOS) ou marginal sur le web

---

## 0. Overview

**URL** : https://help.procreate.com/procreate/handbook/interface-gestures — pas de redirection.

Philosophie affichée : « every part of Procreate is designed to make your workflow faster » tout en gardant une empreinte visuelle minimale. La section couvre 8 sous-pages : Interface, Gestures, Accessibility, Apple Pencil, Keyboard Shortcuts, Copy Paste Menu, QuickMenu, Widgets.

---

## 1. Interface

**URL** : https://help.procreate.com/procreate/handbook/interface-gestures/interface — pas de redirection.

### Résumé
Interface minimale en **trois blocs** : outils de peinture en haut à droite, barre latérale (sidebar) de modification sur le côté, outils d'édition en haut à gauche. Thème sombre charbon par défaut, artwork toujours au premier plan.

### Inventaire exhaustif

**Outils de peinture (haut droite)**
- **Paint** : dessiner/encrer/peindre avec des centaines de brosses.
- **Smudge** (doigt) : mélanger l'artwork et fondre les couleurs.
- **Erase** (gomme) : corriger avec des brosses de gomme personnalisables.
- **Layers** : gérer les calques superposés sans altérer le reste.
- **Color** : sélection/ajustement/harmonisation des couleurs + palettes.

**Sidebar (déplaçable gauche/droite, hauteur réglable)**
- **Curseur Taille de brosse** (haut) : glisser pour l'épaisseur ; maintenir + glisser latéralement = incréments fins.
- **Bouton Modify** (milieu) : accès pipette (eyedropper) ; personnalisable pour d'autres raccourcis.
- **Curseur Opacité** (bas) : de transparent à opaque.
- **Flèches Undo/Redo** : jusqu'à **250 actions** ; appui long = exécution rapide en série.

**Outils d'édition (haut gauche)**
- **Gallery** : organiser, créer des canvas, importer/partager.
- **Actions** (icône clé à molette) : réglages canvas, interface, contrôles tactiles.
- **Adjustments** : corrections colorimétriques, blur, sharpen, noise, clone, liquify, bloom, glitch, halftone, chromatic aberration.
- **Selections** : 4 méthodes de sélection + options avancées.
- **Transform** : mise à l'échelle, warp/mesh, étirement.

**Options de personnalisation**
- **Dark/Light Mode** : Actions → Prefs → Light Interface.
- **Position sidebar** : gauche/droite via Actions → Prefs → Right-hand interface.
- **Hauteur sidebar** : réglable par glissement (ergonomie).
- **Brush Cursor** : aperçu de la forme de brosse avant de tracer.
- **Full Screen** : tap 4 doigts masque l'UI ; re-tap la restaure.
- **Project Canvas** : affichage secondaire (écran externe) pour le détail.

### Notes UI / thème
Thème sombre « charbon » minimal, priorité absolue à la visibilité de l'artwork. Mode clair optionnel pour environnements lumineux. Accents bleus pour les éléments actifs. Trois zones fixes aux coins, canvas central plein cadre.

### Pour Encre Infinie
- Structure 3 blocs (peinture / sidebar / édition) **[DIRECT]** — modèle d'UI idéal pour un canvas web.
- Sidebar avec curseurs Taille/Opacité + bouton Modify **[DIRECT]**.
- 250 undo, appui long pour rafale **[DIRECT]** (déjà pertinent, à câbler sur clic maintenu).
- Dark/Light toggle + position sidebar gauche/droite **[DIRECT]** — facile en CSS.
- Project Canvas (2e écran) **[DIFFICILE]** — peu prioritaire sur le web.

---

## 2. Gestures

**URL** : https://help.procreate.com/procreate/handbook/interface-gestures/gestures — pas de redirection.

### Résumé
Système de gestes multi-touch pour piloter le canvas, l'annulation, le copier-coller, le plein écran, les calques, et des variantes accessibilité + hover Apple Pencil. Tous les gestes sont reconfigurables via **Actions > Prefs > Gesture Controls**.

### Inventaire exhaustif des gestes

**Canvas**
- **Touch to Paint/Smudge/Erase** : 1 doigt = peindre (doigt ou Pencil). Astuce : 1 tap peut déclencher QuickMenu si on utilise le Pencil.
- **Pinch to Zoom** : 2 doigts, écarter = zoom in, rapprocher = zoom out.
- **Pinch-Twist to Rotate** : pincer + rotation circulaire = faire pivoter le canvas.
- **Quick Pinch to Fit Screen** : pincement rapide = ajuster à l'écran ; geste inverse = zoom précédent.

**Undo / Redo / Clear**
- **Two-Finger Tap** = Undo (notification de confirmation ; appui long = rafale). Max 250 états, purgés en sortant vers Gallery ou fermeture app.
- **Three-Finger Tap** = Redo (appui long = rafale).
- **Three-Finger Scrub** (va-et-vient latéral) = vider le calque (Clear).

**Copier/Coller**
- **Three-Finger Swipe Down** = menu flottant Copy & Paste (Cut, Copy, Copy All, Duplicate, Cut & Paste, Paste).

**Interface**
- **Four-Finger Tap** = plein écran (re-tap ou indicateur coin haut-gauche pour restaurer).

**QuickShape**
- **Draw and Hold** : maintenir en fin de tracé = snap en forme géométrique parfaite ; 2e doigt = affiner la forme.

**Précision**
- **Slider Adjustment** : éloigner le doigt du curseur = incréments plus fins (vaut pour tous les sliders).

**Gestes calques (Layer Panel)**
- **Pinch to Merge** : pincer 2 calques = fusion (+ ceux entre eux).
- **Tap** = calque primaire (bleu vif) ; un seul à la fois ; toute peinture l'affecte.
- **Swipe Right** = ajouter un calque secondaire (bleu foncé) ; plusieurs possibles ; peinture toujours sur le primaire.
- **Two-Finger Tap** = opacité du calque (glisser sur canvas). Limité à la sélection si active.
- **Two-Finger Swipe Right** = Alpha Lock (verrou de transparence).
- **Two-Finger Hold** = sélectionner le contenu non-transparent du calque.

**Accessibilité — Single Touch Gestures Companion** (activation : Réglages iPadOS > Procreate)
Fenêtre flottante à 5 boutons : Undo, Redo, Zoom (bascule blanc/bleu), Move (blanc/bleu), Fit Canvas.
- **Single Touch Zoom** : tap-hold-drag depuis le centre vers l'extérieur = zoom in, vers l'intérieur = zoom out ; ligne radiale bleue = intensité ; rotation de la ligne = rotation canvas.
- **Single Touch Move** : tap-drag = déplacer le canvas (désactive la peinture au doigt).
- Limite : Move et Zoom désactivent Paint/Smudge/Erase au doigt.

**Hover (Apple Pencil 2e gen)** (Actions > Gesture Controls > Hover ; iPad Pro 12.9" 6e+/11" 4e+, iPadOS 16.1+)
- **Pinch for Brush Size** : pincer en survol = ajuster la taille.
- **Slide for Brush Opacity** : glisser en survol = ajuster l'opacité.

### Personnalisation Gesture Controls
Toggle individuel de chaque raccourci ; assigner plusieurs raccourcis à une fonction ; sliders de délai touch-and-hold ; **icônes d'avertissement jaunes** en cas de conflit ; impossible de dupliquer une assignation entre fonctions ; **Rapid Undo Delay** = slider du délai avant rafale d'undo.

### Descriptions des illustrations
Icônes de mains stylisées pour chaque config (1/2/3/4 doigts pointés, pinch ouvert/fermé). Code couleur : bouton blanc (inactif) → bleu (actif). Notifications flottantes de confirmation undo/redo. Ligne radiale bleue pour l'intensité zoom.

### Pour Encre Infinie
- Pinch zoom / rotate / quick-pinch-to-fit **[DIRECT]** (déjà attendu d'un canvas web tactile ; sur desktop = molette + touches).
- 2 doigts undo / 3 doigts redo / 3 doigts scrub clear **[ADAPTÉ]** — sur desktop mapper vers Ctrl+Z/Y et un bouton ; garder les gestes sur tablette/trackpad.
- Gestes calques (pinch merge, swipe select, alpha lock, two-finger opacity) **[ADAPTÉ]** — reproduire l'esprit avec clic-glisser sur le panneau calques.
- Panneau Gesture Controls entièrement reconfigurable avec détection de conflits **[ADAPTÉ]** — excellent modèle pour un futur écran « Raccourcis » d'Encre Infinie.
- Single Touch Companion **[ADAPTÉ]** — utile pour l'accessibilité web (souris uniquement).
- Hover Pencil **[DIFFICILE]** — pas d'équivalent web fiable (sauf stylet compatible pointer events).

---

## 3. Accessibility

**URL** : https://help.procreate.com/procreate/handbook/interface-gestures/accessibility — pas de redirection.

### Résumé
Ensemble d'aides pour dextérité et vision réduites. Note clé : « some accessibility features might suit your work flow even if you don't usually have them enabled ».

### Inventaire exhaustif
- **Single Touch Gestures** : interactions 1 doigt pour undo, redo, zoom, move, rotate, fit (fenêtre companion flottante).
- **VoiceOver** (iPadOS) : lit les éléments touchés ; incompatible avec le dessin simultané. Réglages iPadOS > Accessibility > VoiceOver ; raccourci triple-clic bouton.
- **Dynamic Type (Larger Text)** : Réglages iPadOS > Accessibility > Display & Text Sizes > Larger Text ; slider de taille. Astuce : ≥ **66%** = grands pop-ups au tap-hold des petits boutons (hors nav du haut).
- **Color Cards** : swatches agrandies avec titres de couleur dans Palettes (aide daltoniens/malvoyants).
- **Color Description Notifications** : affiche le nom de la couleur active en haut d'écran au changement (Réglages iPadOS > Procreate).
- **Feedback Sounds** : sons d'alerte entrée correcte/incorrecte (Réglages iPadOS > Procreate).
- **Tap Assistance – Initial Touch Location Support** : premier contact = entrée valide, ignore les suivants (tremblements). Réglages iPadOS > Procreate.

**Stabilisation du tracé** (Actions > Preferences > Pressure & Smoothing) :
1. **Stabilization** : moyenne mobile ; plus le trait est rapide, plus il est lissé. Slider %.
2. **Motion Filtering Amount** : algo anti-tremblements ; supprime les extrémités du trait plutôt que de l'écraser vers le centre ; indépendant de la vitesse. Slider %.
3. **Motion Filtering Expression** : restaure l'expressivité des traits stabilisés (actif seulement si Motion Filtering actif ; plus de filtering = moins d'expression). Slider %.
4. **Tip Attachment** : ON par défaut ; ON = le trait démarre au point de contact ; OFF = moyenne de plusieurs points de départ (tremblements).
- Stabilisation aussi paramétrable par brosse (Brush Studio).

### Descriptions des illustrations
Captures (data-URI JPEG) : Single Touch Companion, démo Dynamic Type, Color Cards, notifications de description couleur, toggle Feedback Sounds, contrôles Motion Filtering. Icône main « left-point » pour instructions tactiles. Sidebar TOC hiérarchique + sélecteur de version 5.0–5.4.

### Pour Encre Infinie
- **Stabilization / Motion Filtering / Expression** **[DIRECT]** — critiques pour la qualité du trait ; notre moteur par rubans doit exposer un slider de lissage (moyenne mobile) et idéalement un filtrage anti-tremblements. Priorité haute.
- **Color Cards** + noms de couleurs **[DIRECT]** — simple et fort en accessibilité web.
- **Larger Text / Dynamic Type** **[DIRECT]** — via variables CSS `rem` + réglage utilisateur.
- **VoiceOver** → équivalent ARIA / lecteur d'écran **[ADAPTÉ]**.
- **Feedback Sounds** **[DIRECT]** (Web Audio) mais faible priorité.
- **Tap Assistance** **[DIFFICILE]** — peu pertinent au pointeur.

---

## 4. Apple Pencil

**URL** : https://help.procreate.com/procreate/handbook/interface-gestures/pencil — pas de redirection.

### Résumé
Le Pencil pilote nativement les brosses via **pression**, **inclinaison (tilt)** et **rotation (Pencil Pro)**, plus des gestes (double-tap, squeeze, barrel roll), le **hover**, et **Scribble** (reconnaissance d'écriture).

### Inventaire exhaustif
- **Pressure Sensitivity** : la pression pilote taille/opacité/… selon le mapping de la brosse. Courbe personnalisable (App Pressure Sensitivity Curve) — le Pencil a une grande dynamique, il faut appuyer fort pour 100% par défaut → utile pour les mains légères.
- **Tilt Detection** : l'angle pilote opacité, scatter, texture.
- **Rotation / Barrel Roll (Pencil Pro)** : pilote hue, forme, taille, twirl du Liquify (gauche/droite).
- **Setup** : « Just draw » — aucune connexion au-delà du pairing iPad.

**Double-Tap (Pencil 2e gen)** — options iOS : bascule outil↔gomme (défaut), outil↔dernier outil, afficher palette, off. Options Procreate : drawing assist, eyedropper, QuickShape, QuickMenu, full screen, clear layer, copy-paste menu.

**Squeeze (Pencil Pro)** : QuickShape, QuickMenu, layer select, eyedropper (retombe sur réglages iPadOS si tout désactivé).

**Barrel Roll (Pencil Pro)** : orientation de forme, couleur/interaction couleur, variations de taille, twirl du Liquify.

**Hover** (iPadOS 16.1+, iPad Pro 12.9" 6e/11" 4e+, Pencil 2e gen/Pro) : aperçu curseur temps réel (taille, forme, texture), visualisation tilt/azimuth, sur paint/smudge/erase, gestes taille & opacité.

**Scribble** (iPadOS 14+) : écriture → noms de calques, valeurs numériques dans Brush Studio, champs texte ; gestes standard (circle-to-select, scribble-out).

**Brush Studio** : liaisons dynamiques (scatter↔tilt, couleur↔pression, texture↔input, wet mix/attack, color dynamics↔barrel roll).

### Descriptions des illustrations
Photos d'instruction montrant la prise en main du Pencil ; images encodées (base64) de feedback pression/tilt ; illustrations de gestes « Pencil.png ». Style épuré, captures + icônes.

### Pour Encre Infinie
- **Pression + courbe de pression personnalisable** **[ADAPTÉ]** — via Pointer Events `pressure` (stylets compatibles, trackpad Force). Notre moteur par rubans doit mapper pression→largeur/opacité. Priorité haute pour le rendu expressif.
- **Tilt / azimuth** **[ADAPTÉ]** — `tiltX/tiltY`/`altitudeAngle` existent dans Pointer Events pour certains stylets. Bonus.
- **Barrel roll / squeeze / double-tap** **[DIFFICILE]** — matériel Apple, pas d'équivalent web.
- **Scribble** **[DIFFICILE]** — remplacer par saisie clavier classique.
- **Courbe de pression réglable** = feature différenciante à prévoir dans les settings de brosse.

---

## 5. Keyboard Shortcuts

**URL** : https://help.procreate.com/procreate/handbook/interface-gestures/keyboard — pas de redirection.

### Résumé
Raccourcis clavier complets (clavier externe iPad / Stage Manager). Sur iPadOS < 26, maintenir CMD affiche l'aide. Les menus du haut requièrent le mode fenêtré (Réglages > Multitasking & Gestures > Windowed Apps ON ; double-tap barre du haut puis swipe bas).

### Inventaire exhaustif des raccourcis

**Procreate**
- `⌘,` Réglages · `⌘H` masquer Procreate · `⌥⌘H` masquer les autres apps · `⌘K` menu Actions (clé à molette).

**Edit**
- `⌘Z` undo · `⇧⌘Z` redo · `⌘X` couper · `⌘C` copier · `⌘V` coller · `⌘A` copier tout le visible sélectionné · `⌘J` dupliquer · `⌘D` désélectionner/clear · `⌘⌫` effacer contenu du calque · `X` couleur courante ↔ précédente · `🌐D` dictée · `🌐E` menu emoji (saisie texte).

**Tools**
- `B` paint (ou ouvre Brushes si déjà actif) · `E` erase (idem) · `[` −5% taille · `]` +5% · `⌘[` −1% · `⌘]` +1% · `⇧[` −10% · `⇧]` +10% · `⌘U` Teinte/Saturation/Luminosité · `⌘B` Color Balance · `S` Selections · `V` Transform · `L` Layers · `C` Colors · `⌥` Modify (iPadOS 17+) · `M` Modify (iPadOS ≤17) · `Espace` QuickMenu.
- Transform : `↑↓←→` déplacer le contenu d'1 pixel.

**View**
- `⌘0` plein écran (dans Procreate) · `⌘;` guide de perspective on/off.

**Window** (Stage Manager)
- `⌘W` fermer · `⌘M` minimiser · `🌐F` full screen · `⌃🌐C` centrer · `⌃🌐←/→/↑/↓` moitié gauche/droite/haut/bas · `⌃⇧🌐←/→/↑/↓` arrangements deux fenêtres · `⌥🌐←` Slide Over gauche/droite · `🌐\` masquer Slide Over.

### Descriptions des illustrations
3 images : interface fenêtrée avec barres de menu en haut ; geste double-tap + swipe bas sur la barre ; icône main 1 doigt pointé. Mise en forme « code » des combinaisons.

### Pour Encre Infinie
- **Tous les raccourcis Edit/Tools** **[DIRECT]** — mapper `Ctrl/Cmd+Z/Y/X/C/V/J/D`, `B/E/S/V/L/C`, `[`/`]` avec paliers 1/5/10% (`Ctrl`, base, `Shift`). C'est un plan de raccourcis clavier quasi prêt à l'emploi pour la version desktop web.
- `X` swap couleur, `Espace` QuickMenu, flèches = nudge 1px **[DIRECT]**.
- Raccourcis Window/Stage Manager **[DIFFICILE]** — non pertinents (gérés par le navigateur/OS).

---

## 6. Copy Paste Menu

**URL** : https://help.procreate.com/procreate/handbook/interface-gestures/copypaste — pas de redirection.

### Résumé
Menu flottant ouvert par **swipe 3 doigts vers le bas**. 6 options de presse-papiers. Aussi accessible via QuickMenu et Actions > Add.

### Inventaire exhaustif (6 options)
1. **Cut** — couper un calque ou une sélection (vers le presse-papiers iPadOS).
2. **Copy** — copier calque/sélection (garde l'original).
3. **Copy All** — copier tout le canvas (aplati en une image).
4. **Duplicate** — dupliquer le contenu du calque/sélection dans un nouveau calque.
5. **Cut & Paste** — couper puis coller en un nouveau calque, en un raccourci.
6. **Paste** — coller le presse-papiers (dans une autre œuvre ou app).

### Descriptions des illustrations
Diagramme numéroté des 6 options disposées autour d'un point central.

### Pour Encre Infinie
- Menu Copy/Paste flottant à 6 actions **[ADAPTÉ]** — reproduire le comportement ; ouverture par swipe 3 doigts sur tablette, sinon Ctrl+C/V/X + entrée de menu contextuel sur desktop.
- Copy All (aplatissement) et Cut & Paste (nouveau calque) **[DIRECT]** — logique de calques déjà dans notre pipeline.

---

## 7. QuickMenu

**URL** : https://help.procreate.com/procreate/handbook/interface-gestures/quickmenu — pas de redirection.

### Résumé
Menu **radial à 6 boutons** entièrement personnalisable, ouvert par un geste (Touch, squeeze Pencil Pro, `Espace`…). Profils multiples illimités.

### Inventaire exhaustif
**Ouverture** : Actions > Prefs > Gesture controls > QuickMenu, toggle un raccourci. Recommandé : Touch ou squeeze pour ne pas gêner la peinture au doigt.
- Tap 1 doigt : ouvre le menu (reste affiché jusqu'au choix).
- Touch-drag : maintenir, glisser vers un bouton, relâcher = sélection (muscle-memory).

**Config par défaut (6 boutons)** : New Layer, Flip Horizontally, Copy, Merge Down, Clear Layer, Flip Vertically.

**Personnalisation** : ouvrir QuickMenu, appui long sur un bouton → menu **Set Action** avec **59 options** :
- Outils : Paint, Smudge, Erase, Eyedropper, Selection Tool, Transform, Clone.
- Calques : New/Delete/Duplicate Layer, Merge Down, Clear Layer, Fill Layer, Select Layer Contents, Layer Select, Layer Opacity, Layer visibility, Solo Visibility, Alpha Lock.
- Canvas : Flip Horizontally/Vertically, Actual Size, Fit to screen, Full screen, Flip Canvas.
- Copy/Paste : Copy, Copy Canvas, Cut, Clipboard, Paste.
- Guides/Assist : 2D Guide, Isometric Guide, Perspective Guide, Symmetry Guide (Visibility), Drawing Assist, QuickShape, QuickShape stroke.
- Couleur/Ajust. : Previous Color, Recolor, Open Color Panel, Adjustments, Open Adjustments, Liquify.
- Animation (si Animation Assist) : Animation Assist, Onion Skin, Next/Previous Frame.
- Avancé : Reference Companion, Page Assist, Dynamic Brush Scaling, Project Canvas, Single touch move/zoom, Add Text, Select Brush, Previous Brush.
- Utilitaire : Undo, Redo, No Action.

**Profils** : bouton central (« QuickMenu 1 ») → menu Profils ; `+` = nouveau profil (tout en No Action) ; appui long sur bouton = assigner ; double-tap titre = renommer ; tap nom = basculer.

### Descriptions des illustrations
Diagramme radial (6 positions), icônes mains (1 doigt pointé, left-point pour le touch-drag). Style minimaliste.

### Pour Encre Infinie
- **Menu radial personnalisable à 6 boutons + profils** **[ADAPTÉ]** — excellent pattern web (SVG/CSS radial + touch-drag ou clic). Fort différenciateur UX. Priorité moyenne-haute.
- Ouverture par `Espace` ou clic maintenu **[DIRECT]**.
- La liste des 59 actions = **cartographie de fonctionnalités cible** pour Encre Infinie (roadmap) : y piocher celles déjà en place (Paint/Erase/Selection/QuickShape/Color) et prioriser les prochaines (New Layer, Fill, Alpha Lock, Flip, Merge).

---

## 8. Widgets

**URL** : https://help.procreate.com/procreate/handbook/interface-gestures/widgets — pas de redirection.

### Résumé
Widget d'écran d'accueil iPadOS 14+ : affiche la dernière œuvre travaillée et sert de raccourci direct.

### Inventaire exhaustif
- Affiche « the last artwork you worked on » (miniature).
- Tap = **bypass la Gallery** et ouvre directement la dernière œuvre.
- Requiert iPadOS 14+.
- Doc minimale : pas de tailles (small/medium/large), pas de config détaillée.

### Descriptions des illustrations
Une illustration : le widget sur l'écran d'accueil avec miniature d'artwork.

### Pour Encre Infinie
- Widget écran d'accueil **[DIFFICILE]** — spécifique iPadOS. Équivalent web possible : **PWA installable** + raccourci « reprendre le dernier dessin » (deep link vers le dernier canvas). **[ADAPTÉ]** en tant que concept.

---

## Notes UI / thème (transverse à la section)
- **Thème sombre charbon** par défaut, mode clair optionnel ; accents **bleus** pour l'état actif/sélection.
- Disposition **3 coins + canvas plein cadre**, empreinte visuelle minimale.
- Icônes de mains stylisées pour la doc des gestes ; notifications flottantes de confirmation.
- Curseurs avec zone de précision (éloignement = incréments fins).
- Reda veut à terme **ce même style** : sombre, minimal, outils aux coins, artwork au centre, bleu comme couleur d'accent.

---

## Top 10 à retenir pour le clone

1. **Structure d'UI en 3 blocs** (peinture haut-droite, sidebar latérale, édition haut-gauche) avec canvas plein cadre — modèle directeur de l'interface d'Encre Infinie.
2. **Sidebar Taille/Modify/Opacité + Undo/Redo (250 états, appui long = rafale)** — à câbler tel quel.
3. **Thème sombre charbon + mode clair + accent bleu + sidebar gauche/droite** — direction visuelle cible.
4. **Plan de raccourcis clavier complet** (Edit/Tools) quasi prêt à porter en desktop web : Z/Y/X/C/V/J/D, B/E/S/V/L/C, `[`/`]` avec paliers 1/5/10%, `X`, `Espace`, flèches nudge.
5. **QuickMenu radial 6 boutons + profils + 59 actions** — pattern UX fort et roadmap de fonctionnalités à la fois.
6. **Stabilisation du trait** (Stabilization / Motion Filtering / Expression / Tip Attachment) — indispensable pour la qualité du moteur par rubans ; exposer au minimum un slider de lissage.
7. **Panneau Gesture Controls reconfigurable** avec détection de conflits (icônes jaunes) — futur écran « Raccourcis & gestes » paramétrable.
8. **Gestes cœur du canvas** : pinch zoom/rotate, quick-pinch-to-fit, 2 doigts undo / 3 doigts redo / 3 doigts scrub clear — porter tactile + fallback souris/clavier.
9. **Menu Copy/Paste 6 actions** (dont Copy All aplati, Cut & Paste en nouveau calque) — logique de calques directe.
10. **Accessibilité** : Color Cards + noms de couleurs, Dynamic Type, courbe de pression réglable, Single Touch Companion — quelques wins faciles et différenciants sur le web.
