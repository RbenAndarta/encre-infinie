# Relevé exhaustif du Procreate Handbook — Interface, Galerie, Actions

> Source : help.procreate.com/procreate/handbook (récupéré le 2026-09-30, `curl` + parseur
> `html.parser` maison, contenu extrait entre `id="handbook-content"` et la section
> « Related Articles »). Toutes les images citées existaient déjà dans
> `docs/procreate-handbook/photos/manifest.csv` (471 images) : **aucune image nouvelle
> téléchargée** pour ce lot (voir `referentiel/images-1.csv`, vide). Les chemins d'image sont
> donnés relatifs à `docs/procreate-handbook/photos/`.
>
> Convention : le nom de chaque `###` est le nom EXACT tel qu'il apparaît dans l'UI/le manuel
> Procreate (anglais), suivi de sa traduction française entre parenthèses au premier usage.

---

## Introduction — https://help.procreate.com/procreate/handbook/introduction

Page de garde du manuel, sans réglage ni geste : un paragraphe de présentation.

**Technique** : « Procreate is the most advanced painting app ever designed for a mobile
device. Created to work in harmony with iPad Pro and Apple Pencil, Procreate gives you the
feeling of real-world drawing with the power of digital art. » — aucun contrôle, aucune
valeur.

**Visuel** : texte seul en tête de la page Handbook, avec un sélecteur de version du manuel
dans la barre latérale (5.0 → 5.4) qui n'est pas une fonctionnalité de l'app elle-même.

**Images** : aucune.

---

## Interface and Gestures — https://help.procreate.com/procreate/handbook/interface-gestures

Page sommaire (hub) de la section, sans réglage propre : elle liste et résume ses 8
sous-pages (Interface, Gestures, Accessibility, Apple Pencil, Keyboard Shortcuts, Copy Paste
Menu, QuickMenu, Widgets), chacune traitée en détail ci-dessous.

**Technique** : « Every part of Procreate is designed to make your workflow faster. Keep
your art in focus with a minimal interface. Or use multi-touch gestures for effortless
control. »

**Visuel** : simple liste de 8 cartes-résumé (« See section ») renvoyant chacune à sa
sous-page.

**Images** : aucune sur cette page hub.

---

## Interface — https://help.procreate.com/procreate/handbook/interface-gestures/interface

### Interface Layout (disposition de l'interface)

**Technique** : l'interface de Procreate se compose de 3 zones : la barre d'outils de
peinture en haut à droite, la barre latérale de modification à gauche, et la barre d'outils
d'édition en haut à gauche. Une capture annotée (points 1 à 14) identifie chaque élément.

**Visuel** : plein écran, deux barres horizontales en haut (gauche/droite) + une barre
verticale latérale ; conçue pour garder le focus sur le canvas.

**Usage** : un artiste n'a rien à configurer pour commencer — il ouvre un canvas et retrouve
toujours les 3 zones aux mêmes emplacements. Le repérage se fait par habitude : œil vers la
barre du haut pour changer d'outil ou de calque, main gauche vers la barre latérale pour la
taille/opacité pendant que la main droite (ou le Pencil) dessine.

**Effet des réglages** : disposition fixe (non un réglage en soi) ; sert de repère avant de
personnaliser via Dark/Light, Left/Right Sidebar, Movable Sidebar, etc. ci-dessous.

**Images** : `interface-gestures/interface/01-interface.jpg` (capture annotée 1-14).

### Paint (peindre)

**Technique** : outil de dessin ; « hundreds of smooth and versatile brushes », brosses
organisables en bibliothèques, import de brosses personnalisées, partage de créations.

**Visuel** : icône pinceau, barre d'outils de peinture (haut droite).

**Usage** : taper l'icône Paint pour l'activer (elle se surligne), puis dessiner directement
sur le canvas au doigt ou au Pencil. Un second tap sur l'icône alors que Paint est déjà actif
ouvre la bibliothèque de brosses pour en changer.

**Effet des réglages** : pas de curseur propre à Paint — c'est un sélecteur d'outil ; l'effet
du trait dépend ensuite de la brosse choisie (Brush Studio) et des curseurs Brush size/
opacity de la barre latérale.

### Smudge (estomper/mélanger)

**Technique** : mélange les couleurs et l'artwork ; utilise les mêmes bibliothèques de
brosses que Paint pour varier les effets d'estompage.

**Visuel** : icône doigt/estompe, barre d'outils de peinture.

**Usage** : activer Smudge puis frotter sur une zone déjà peinte pour fondre les couleurs
entre elles (dégradés, fondus de carnation, flou directionnel). Choisir une brosse à bords
doux pour un fondu large, une brosse texturée pour un mélange plus granuleux.

**Effet des réglages** : plus l'opacité/la taille de la brosse Smudge sont hautes, plus le
mélange est fort et couvre une grande zone en un seul passage — utile pour lisser vite un
aplat, à réduire pour des transitions fines et contrôlées.

### Erase (gomme)

**Technique** : corrige les erreurs et permet des ajustements fins ; accès aux mêmes
bibliothèques de brosses pour assortir la gomme au style du trait.

**Visuel** : icône gomme, barre d'outils de peinture.

**Usage** : activer Erase puis passer sur la zone à effacer. Choisir la **même brosse** que
celle utilisée pour peindre garde une gomme cohérente avec la texture du trait (bord identique
à l'aplat au lieu d'un bord de gomme générique).

**Effet des réglages** : opacité basse = gomme partielle (éclaircit sans effacer totalement,
utile pour estomper un bord) ; opacité 100 % = efface complètement les pixels sous le trait.

### Layers (calques)

**Technique** : peindre des objets superposés sans altérer le travail déjà fait ; déplacer,
éditer, recolorer, supprimer chaque élément individuellement.

**Visuel** : icône calques (carrés empilés), barre d'outils de peinture.

**Usage** : ouvrir le panneau Layers avant de commencer une nouvelle étape (esquisse, ligne,
couleur, ombres sur des calques séparés) pour pouvoir revenir sur chaque étape sans toucher
aux autres. Workflow typique : calque de croquis en bas, opacité réduite, nouveau calque
au-dessus pour l'encrage.

**Effet des réglages** : le nombre de calques disponibles dépend de la taille du canvas (voir
Canvas Information → Layers plus bas) — un canvas plus grand/plus haute résolution réduit le
nombre maximal de calques.

### Color (couleur)

**Technique** : sélectionner, ajuster, harmoniser la couleur ; plusieurs interfaces de
sélection selon le workflow ; sauvegarde/import/partage de palettes ; glisser-déposer une
couleur directement dans l'œuvre.

**Visuel** : pastille de couleur active, barre d'outils de peinture.

**Usage** : taper la pastille pour ouvrir le panneau Couleur (roue/classic/harmonie/valeur/
palettes selon l'onglet choisi), sélectionner une teinte, puis peindre — la couleur active
s'applique au trait suivant. Glisser une couleur du panneau directement sur le canvas pour
la déposer en aplat sans changer d'outil.

**Effet des réglages** : chaque onglet du panneau (Disc, Classic, Harmony, Value, Palettes)
change seulement la *façon de choisir* la couleur, pas son rendu final — le choix dépend du
contrôle voulu (teinte précise vs. harmonies automatiques vs. swatches réutilisables).

### Brush size (taille de la brosse)

**Technique** : contrôle par curseur (slider) vertical, en haut de la barre latérale gauche.
Glisser vers le haut = trait plus épais ; vers le bas = trait plus fin. Toucher n'importe où
le long du curseur = saut direct à cette valeur (réglage grossier). Tenir le curseur et
glisser le doigt latéralement, sans le relâcher, puis monter/descendre = mode fin (le curseur
se déplace alors par incréments plus petits — c'est le geste générique « Precise Slider
Control », voir page Gestures).

**Visuel** : curseur vertical, partie haute de la barre latérale gauche.

**Usage** : ajuster ce curseur avant chaque nouveau type de trait (grosse brosse pour bloquer
des masses de couleur, petite brosse pour les détails). Pour un réglage précis (ex. reproduire
exactement la taille d'un trait existant), utiliser le mode fin (glisser latéralement) plutôt
que de taper directement sur le curseur.

**Effet des réglages** : valeur haute = trait large, couvre vite de grandes surfaces mais perd
en précision de contour ; valeur basse = trait fin, adapté aux détails et à la finition mais
plus lent à couvrir une zone.

### Modify button (bouton Modify)

**Technique** : bouton carré au centre de la barre latérale, entre les deux curseurs.
Appui bref = invoque l'Eyedropper (pipette) : glisser sur une couleur du canvas puis relâcher
pour la sélectionner. Variante : maintenir le bouton puis toucher n'importe où pour
sélectionner une couleur avec l'Eyedropper. Le bouton est reprogrammable (raccourcis
personnalisés) via Gesture Controls.

**Visuel** : bouton carré, centre de la barre latérale gauche, entre le curseur de taille et
celui d'opacité.

**Usage** : pendant qu'on peint, appuyer sur Modify puis glisser sur une couleur déjà posée
sur le canvas pour la récupérer comme couleur active sans quitter l'outil en cours — pratique
pour reprendre une teinte de peau ou d'ombre déjà mélangée.

**Effet des réglages** : si reprogrammé (Gesture Controls) vers une autre fonction que
l'Eyedropper, le bouton perd son usage pipette par défaut au profit du raccourci choisi.

### Brush opacity (opacité de la brosse)

**Technique** : curseur vertical (bas de la barre latérale). Glisser haut/bas = opacité de
transparent à solide. Même mécanisme de réglage fin que Brush size (tenir + glisser
latéralement puis haut/bas pour des incréments plus petits).

**Visuel** : curseur vertical, partie basse de la barre latérale gauche.

**Usage** : baisser l'opacité pour construire un effet en plusieurs passages successifs (ombre
qui s'accumule, glacis de couleur) plutôt qu'un aplat uniforme en un seul geste ; remonter à
100 % pour un trait plein et définitif (ex. lignes d'encrage).

**Effet des réglages** : opacité basse = chaque passage de brosse s'additionne progressivement
(zones de croisement plus sombres/saturées) ; opacité 100 % = un seul passage suffit à obtenir
la couleur pleine, sans accumulation visible en cas de repassage.

### Undo / Redo arrows (flèches Annuler / Rétablir)

**Technique** : flèche du haut = Undo (annuler la dernière action) ; flèche du bas = Redo.
Une notification apparaît en haut de l'interface pour indiquer l'action affectée. Limite :
**jusqu'à 250 actions**. Maintenir l'une ou l'autre flèche = Undo/Redo rapide en rafale sur
plusieurs actions.

**Visuel** : deux flèches (haut/bas) en bas de la barre latérale gauche.

**Usage** : taper pour annuler/rétablir une action ; maintenir pour reculer/avancer vite sur
plusieurs étapes (ex. revenir avant une série de traits d'essai). Combiné utile : Undo rapide
pour comparer un « avant/après » d'un effet en le faisant/défaisant plusieurs fois de suite.

**Effet des réglages** : le plafond de 250 actions et le comportement « Simplified Undos »
(voir Preferences plus bas) déterminent jusqu'où on peut reculer — avec Simplified Undos actif
(par défaut), on peut remonter plus loin car les étapes internes d'un même mode (ex.
Transform) comptent pour une seule action.

### Gallery (galerie), Actions, Adjustments, Selections, Transform (barre d'édition, haut gauche)

**Technique** :
- **Gallery** : organisation et gestion des œuvres ; création de nouveaux canvases, import
  d'images, partage.
- **Actions** : insérer, partager, ajuster le canvas et ses éléments ; réglages d'interface
  et de tactile.
- **Adjustments** : effets d'image professionnels (Gradient Mapping, Blur, Sharpen, Noise,
  Clone, Liquify, Bloom, Glitch, Halftone, Chromatic Aberration).
- **Selections** : 4 méthodes de sélection + options avancées.
- **Transform** : étirer, déplacer, manipuler l'image (du scaling simple au warp mesh).

**Visuel** : 5 icônes en barre d'outils d'édition (haut gauche).

**Usage** : ce sont les 5 points d'entrée de tout ce qui n'est pas « peindre directement » —
un artiste y revient pour changer de canvas (Gallery), exporter/paramétrer (Actions), corriger
la lumière/le grain (Adjustments), isoler une zone (Selections), ou repositionner un élément
déjà peint (Transform).

**Effet des réglages** : icônes de navigation, pas de valeur réglable en soi — chacune ouvre
son propre sous-système détaillé dans les autres chapitres du manuel.

### Dark / Light interface (mode sombre / clair)

**Technique** : 2 modes visuels. Dark Mode = interface charbon discrète, focus sur l'œuvre.
Light Mode = contraste plus élevé, adapté aux environnements lumineux. Accès :
**Actions → Prefs → Light Interface**.

**Visuel** : bascule (toggle) dans le panneau Prefs.

**Usage** : basculer en Light Interface quand on travaille en extérieur ou sous forte lumière
ambiante (l'interface sombre devient difficile à lire) ; revenir en Dark pour un jugement des
couleurs plus neutre en intérieur/faible lumière (un cadre trop clair autour du canvas biaise
la perception du contraste de l'œuvre).

**Effet des réglages** : bascule binaire — change uniquement le chrome de l'interface (menus,
panneaux), jamais les couleurs du canvas lui-même.

### Left / Right Sidebar (barre latérale gauche / droite)

**Technique** : la barre latérale est pensée pour la main gauche pendant que la droite
peint ; le réglage **Right-hand interface** (Actions → Prefs → Right-hand interface) la
bascule de l'autre côté du canvas.

**Visuel** : bascule dans Prefs ; change la position physique de toute la barre latérale.

**Usage** : un artiste gaucher (qui tient le Pencil de la main gauche) active Right-hand
interface pour libérer sa main gauche de dessin et garder la barre latérale sous sa main
droite libre.

**Effet des réglages** : bascule binaire, purement ergonomique — aucun effet sur le rendu,
seulement sur le confort de manipulation des curseurs pendant le dessin.

### Movable Sidebar (barre latérale déplaçable)

**Technique** : glisser un doigt depuis le bord de l'interface par-dessus le bouton Modify
fait sortir la barre latérale ; on peut alors la faire glisser haut/bas puis relâcher pour la
positionner. Fonctionne en mode gauche comme en mode droite.

**Visuel** : geste de drag depuis le bord de l'écran ; pas de réglage numérique, juste un
positionnement libre en hauteur.

**Usage** : repositionner la barre à hauteur du pouce quand on tient l'iPad en main (dessin
nomade) plutôt qu'assis à un bureau où la position par défaut convient déjà.

**Effet des réglages** : position libre, sans valeur à retenir — purement un confort de prise
en main, aucun effet sur le dessin.

### Brush cursor (curseur de brosse)

**Technique** : quand activé, le contour de la forme de la brosse s'affiche à chaque contact
avec le canvas (aperçu de la marque avant de peindre). Accès :
**Actions → Prefs → Brush cursor** (bascule on/off).

**Visuel** : toggle dans Prefs ; contour affiché en surimpression sur le canvas au toucher.

**Usage** : activer pour les brosses à forme irrégulière ou texturée (calligraphie, textures)
afin de voir l'empreinte avant de poser le trait ; désactiver pour un rendu écran plus épuré
avec des brosses rondes classiques dont la taille est déjà bien connue.

**Effet des réglages** : bascule binaire ; combinée à **Advanced cursor → Brush outline
style** (voir Preferences), détermine si ce contour est en niveaux de gris adaptatifs, dans la
couleur active, ou définie par brosse.

### Hide Interface (masquer l'interface / plein écran)

**Technique** : **4 doigts** sur l'écran invoquent le mode Full Screen : l'interface glisse
hors de vue pour une vue nette du canvas. Refaire le geste à 4 doigts, ou toucher l'indicateur
Full Screen (coin supérieur gauche), pour la faire revenir. En Full Screen, les Gestures
restent disponibles pour invoquer les outils les plus courants.

**Visuel** : geste 4-doigts (tap) ; petit indicateur discret en haut à gauche pendant le mode
plein écran.

**Usage** : masquer l'interface pour juger une composition sans les distractions des menus
(vérification finale avant export), ou pour partager l'écran/streamer sans afficher les
réglages. Les gestes multi-doigts restent utilisables pour changer d'outil sans faire
réapparaître l'interface.

**Effet des réglages** : bascule binaire, aucun effet sur le document — seulement sur ce qui
est affiché à l'écran.

### Project Canvas (projeter le canvas)

**Technique** : connecter un second écran (câble ou AirPlay) puis activer
**Actions → Prefs → Project canvas** pour afficher uniquement le canvas en plein écran sur cet
écran, sans interface, zoom ni interruption.

**Visuel** : toggle dans Prefs ; sortie vidéo externe dédiée, canvas seul.

**Usage** : utile en cours/démonstration (l'auditoire voit uniquement l'œuvre sur le
vidéoprojecteur/écran externe pendant que l'artiste garde son interface complète sur l'iPad),
ou pour travailler le détail sur l'iPad tout en surveillant l'effet d'ensemble sur le grand
écran.

**Effet des réglages** : bascule binaire ; aucun réglage de qualité/résolution associé — le
second écran affiche simplement le canvas à sa résolution native.

**Images (page Interface)** : `interface-gestures/interface/01-interface.jpg` (disposition
annotée), `02-interface.jpg`, `03-interface.png` (icône main), `04-interface.jpg`,
`05-interface.jpg`, `06-interface.jpg`, `07-interface.jpg`, `08-interface.png` (icône main),
`09-interface.jpg`, `10-interface.png` (icône main).

---

## Gestures — https://help.procreate.com/procreate/handbook/interface-gestures/gestures

### Basic Gestures — Touch to Paint / Smudge / Erase (toucher pour peindre/estomper/gommer)

**Technique** : toucher l'outil (Paint/Smudge/Erase) puis toucher le canvas pour dessiner —
fonctionne au doigt, pas besoin d'Apple Pencil. Astuce : si on utilise l'Apple Pencil, on peut
réassigner le tap 1 doigt à QuickMenu (Gesture Controls) plutôt qu'à la peinture.

**Visuel** : icône main « 1 doigt ».

**Usage** : pratique surtout sans Pencil (démonstration rapide, correction d'un détail sans
prendre le stylet posé plus loin). Un artiste équipé d'un Pencil désactive souvent ce
comportement par défaut pour éviter de peindre accidentellement au doigt en manipulant
l'iPad.

**Effet des réglages** : geste sans valeur réglable — juste une bascule d'assignation (tap
1 doigt = peindre ou = QuickMenu) via Gesture Controls.

**Images** : `interface-gestures/gestures/02-gestures.png`.

### Pinch to Zoom (pincer pour zoomer)

**Technique** : pincer les doigts (rapprocher) = dézoomer ; écarter = zoomer.

**Usage** : geste de navigation permanent — dézoomer pour juger la composition d'ensemble,
zoomer pour peindre un détail fin (yeux, texte, contours), va-et-vient constant pendant une
session.

**Effet des réglages** : pas de curseur — l'amplitude du zoom suit directement l'écart des
doigts ; combiné à **Rotate with pinch zoom** (Gesture Options) le pincement peut aussi
tourner le canvas en même temps, ou rester zoom pur si cette option est désactivée.

**Images** : `interface-gestures/gestures/04-gestures.png`.

### Pinch-Twist to Rotate (pincer-tordre pour tourner)

**Technique** : en pinçant le canvas, tourner les doigts en rotation fait pivoter le canvas à
l'angle voulu.

**Usage** : pivoter le canvas à l'angle naturel du poignet pour tracer une courbe confortable
(technique classique de dessin traditionnel transposée au numérique), puis repasser à plat
pour vérifier que le trait a l'air juste sans l'inclinaison.

**Effet des réglages** : rotation libre, sans valeur numérique ; se désactive globalement via
**Gesture Options → Rotate with pinch zoom** (off) si l'on veut zoomer sans jamais tourner par
erreur.

**Images** : `04-gestures.png` (même illustration que Pinch to Zoom).

### Quick Pinch to Fit to Screen (pincement rapide pour ajuster à l'écran)

**Technique** : même geste que Pinch to Zoom mais effectué très vite ; le canvas « pop » à sa
taille maximale d'affichage. Conseil : relâcher les doigts en fin de geste pour un résultat
net. Refaire le Quick-Pinch en sens inverse pour retrouver exactement la vue précédente.

**Usage** : geste réflexe pour revenir instantanément à la vue d'ensemble après avoir zoomé
loin dans un détail, sans avoir à dézoomer manuellement par étapes.

**Effet des réglages** : bascule entre deux états (ajusté à l'écran / dernier zoom) — aucune
valeur à régler, seulement la vitesse d'exécution du geste qui détermine s'il est reconnu
comme « Quick » ou comme un pincement normal.

**Images** : `interface-gestures/gestures/07-gestures.png`.

### Two-finger Tap to Undo (tap 2 doigts pour annuler)

**Technique** : tap 2 doigts (ensemble ou écartés) = annule la dernière action ; une
notification en haut de l'interface précise l'action annulée. Maintenir 2 doigts = Undo
rapide en rafale (s'arrête au relâché). Limite : jusqu'à 250 actions. Piège : quitter vers la
Galerie ou quitter Procreate **efface tous les états d'Undo** (équivalent à une sauvegarde
définitive). Le délai avant déclenchement du Rapid Undo se règle via
**Actions → Prefs → Rapid Undo Delay** (slider, 0 → 1,5 s).

**Usage** : réflexe le plus utilisé de Procreate — annuler un trait raté immédiatement après
l'avoir posé. Pour revenir loin en arrière (essais multiples), maintenir 2 doigts plutôt que
de taper en rafale.

**Effet des réglages** : **Rapid Undo Delay** proche de 0 = le défilement rapide démarre
presque immédiatement au maintien (pratique en retouche intensive, mais risque de déclencher
un Undo rapide par accident lors d'un tap un peu long) ; proche de 1,5 s = plus de marge avant
le déclenchement (plus sûr pour un tap intentionnel).

**Images** : `interface-gestures/gestures/09-gestures.png`.

### Three-finger Tap to Redo (tap 3 doigts pour rétablir)

**Technique** : tap 3 doigts = Redo ; maintenir 3 doigts = Redo rapide en rafale.

**Usage** : rétablir une action après un Undo par excès de prudence ; utile en A/B rapide
(Undo/Redo alternés) pour comparer une retouche avant/après.

**Effet des réglages** : pas de valeur propre ; dépend du même plafond de 250 actions et du
mode Simplified Undos que Undo.

**Images** : `interface-gestures/gestures/10-gestures.png`.

### Three-finger Scrub to Clear (frotter 3 doigts pour vider le calque)

**Technique** : mouvement de « frottement » latéral avec 3 doigts sur le canvas = vide
entièrement le contenu du calque actif.

**Usage** : effacer rapidement un calque d'essai (croquis raté, calque de test de couleur)
sans passer par le panneau Layers → Clear.

**Effet des réglages** : action tout-ou-rien — vide 100 % du calque Primary actif, jamais un
calque Secondary ni une zone partielle (pour une zone partielle, utiliser une Sélection puis
Clear).

**Images** : `10-gestures.png`.

### Three-finger Swipe to Cut/Copy/Paste (glisser 3 doigts vers le bas pour le menu Copier/Coller)

**Technique** : glisser 3 doigts vers le bas invoque le menu flottant Copy & Paste (Cut,
Copy, Copy All, Duplicate, Cut & Paste, Paste). Voir la page dédiée **Copy Paste Menu**
ci-dessous.

**Usage** : accès le plus rapide au presse-papiers en plein dessin, sans lâcher le canvas pour
aller chercher Actions → Add.

**Effet des réglages** : geste d'invocation seulement — le choix du bouton dans le menu qui
s'ouvre détermine l'action réelle (voir détail de chaque option dans Copy Paste Menu).

**Images** : `10-gestures.png`.

### Four-finger Tap for Full Screen (tap 4 doigts pour le plein écran)

**Technique** : tap 4 doigts = active/désactive le mode Full Screen (voir aussi « Hide
Interface » ci-dessus).

**Usage** : à utiliser juste avant une capture d'écran propre de l'œuvre, ou pour se
concentrer sans la distraction des menus sur une session longue.

**Effet des réglages** : bascule binaire, aucun effet sur le document.

### Draw and Hold for QuickShape (dessiner et maintenir pour QuickShape)

**Technique** : dessiner une ligne/forme puis maintenir le doigt ou le pencil en fin de trait
= le trait « snap » vers une ligne droite ou la forme géométrique la plus proche détectée. En
maintenant, un second doigt qui tap = passe à la version « parfaite » de cette forme (double
niveau de perfection).

**Usage** : tracer une ellipse ou un rectangle à main levée puis maintenir pour obtenir une
forme nette — beaucoup plus rapide que de passer par un outil de forme dédié pour des
éléments géométriques simples (cases de BD, cadres, ballons de dialogue).

**Effet des réglages** : le premier niveau de maintien donne une forme « redressée » proche du
tracé d'origine (angles arrondis conservés) ; le second niveau (tap d'un 2ᵉ doigt) force la
forme géométrique parfaite (cercle/rectangle exact).

### Precise Slider Control (contrôle précis des curseurs)

**Technique** : sur n'importe quel curseur de Procreate, saisir le curseur puis éloigner le
doigt de la barre latérale avant de glisser haut/bas = incréments plus fins. Plus le doigt
est éloigné du curseur, plus le contrôle est fin.

**Usage** : à utiliser chaque fois qu'une valeur doit être ajustée finement (taille de brosse
pour un détail précis, opacité pour un glacis subtil) plutôt que de viser directement le bon
point sur le curseur.

**Effet des réglages** : plus la distance au curseur est grande au moment du glissement, plus
un même mouvement de doigt correspond à un petit delta de valeur — c'est la distance, pas la
vitesse, qui pilote la finesse.

### Accessibility Gestures — Single Touch Gestures Companion

**Technique** : fenêtre compagnon flottante activable via **iPadOS Settings → Procreate →
Single Touch Gestures Companion**. Reste affichée en permanence tant qu'elle n'est pas
désactivée. Contient 5 boutons : **Undo** (remplace le tap 2 doigts par un tap 1 doigt sur le
bouton), **Redo** (remplace le tap 3 doigts), **Zoom** (remplace pincement 2 doigts + rotation
par des gestes 1 doigt ; bouton passe de blanc à bleu une fois activé), **Move** (remplace le
tap-glisser 2 doigts par un geste 1 doigt ; bouton blanc→bleu activé), **Fit Canvas**
(remplace le Quick-Pinch par un tap 1 doigt).

**Visuel** : fenêtre flottante au-dessus du canvas, 5 boutons, capture annotée (points 1-5).

**Usage** : pour un artiste ne pouvant pas faire de gestes multi-doigts (mobilité réduite),
active la fenêtre puis pilote tout au doigt unique — Undo/Redo redeviennent un simple tap, et
Zoom/Move deviennent des bascules qu'on active avant le geste 1 doigt correspondant.

**Effet des réglages** : chaque bouton est un simple **remplaçant** d'un geste multi-doigts
par un geste 1 doigt équivalent — aucune perte de fonctionnalité, seulement un changement du
nombre de doigts requis.

**Images** : `interface-gestures/gestures/09-gestures.png` (icônes) puis capture annotée.

### Single Touch Zoom (zoom à un seul doigt)

**Technique** : une fois Zoom activé, tap-maintien-glisser fait apparaître une ligne
radiale bleue depuis le centre du canvas jusqu'au doigt — sa longueur indique le niveau de
zoom. Glisser vers l'extérieur = zoom avant (ligne plus longue) ; vers le centre = zoom
arrière (ligne plus courte). Réglage fin : démarrer le tap plus près du bord de l'écran (plus
la distance au centre est grande au premier contact, plus le contrôle est fin). Rotation :
tap-glisser sur le bord du canvas fait apparaître la même ligne bleue, la tourner fait
pivoter le canvas (même astuce de finesse près du bord). Désactivation : re-taper le bouton
Zoom (repasse de bleu à blanc). Limite : active, Zoom empêche Paint/Smudge/Erase au doigt.

**Usage** : activer le bouton Zoom, puis tap-maintenir-glisser vers le bord de l'écran pour
zoomer/tourner sans geste à 2 doigts ; penser à redésactiver le bouton avant de reprendre le
dessin au doigt (sinon impossible de peindre).

**Effet des réglages** : la longueur de la ligne radiale = facteur de zoom appliqué ; démarrer
le geste loin du centre donne un contrôle plus progressif qu'un démarrage près du centre (où
un petit mouvement change beaucoup le zoom).

### Single Touch Move (déplacement à un seul doigt)

**Technique** : tap-glisser sur le canvas déplace la vue ; désactivation en re-tapant le
bouton Move. Limite : actif, empêche Paint/Smudge/Erase au doigt.

**Usage** : activer Move pour repositionner la vue au doigt seul, puis redésactiver avant de
reprendre le dessin.

**Effet des réglages** : bascule binaire ; aucun réglage de vitesse/inertie associé.

### Hover Gestures (gestes de survol Apple Pencil)

**Technique** : à activer via **Actions → Gesture controls → Hover** (toggle). Deux gestes :
**Pinch to alter brush size** — en survolant juste au-dessus du canvas, pincer vers
l'intérieur = réduit la taille de la brosse, écarter = l'augmente (astuce : avec Brush
Cursor activé, ce geste permet d'ajuster à la taille d'un trait déjà présent). **Slide to
alter brush opacity** — glisser gauche/droite (ou haut/bas au doigt) en survol = diminue/
augmente l'opacité. Prérequis : **iPadOS 16.1+**, **iPad Pro 12.9″ (6ᵉ gén.) ou 11″
(4ᵉ gén.)**, **Apple Pencil 2ᵉ génération**.

**Usage** : ajuster taille/opacité sans toucher la barre latérale ni lâcher le Pencil — geste
au ras du canvas juste avant de poser le trait, très utilisé en dessin rapide pour rester dans
le flux.

**Effet des réglages** : le pincement pilote la même valeur que le curseur Brush size (barre
latérale) — c'est un raccourci gestuel, pas une valeur indépendante ; idem pour le
glissement/opacité.

### Layer Gestures (gestes sur le panneau Calques)

**Technique** :
- **Pinch to Merge** : pincer 2 calques ensemble = les fusionne (fusionne aussi tout calque
  intercalé entre les deux).
- **Tap to select Primary Layer** : tap sur un calque = le rend Primary (surligné bleu vif) ;
  **un seul** calque Primary à la fois ; c'est celui qui reçoit le dessin.
- **Swipe Right to select Secondary Layer** : glisser à droite sur un calque = l'ajoute en
  Secondary (bleu foncé) ; nombre de Secondary illimité, mais dessin toujours sur le Primary
  seul.
- **Two-finger Tap for Layer Opacity** : tap 2 doigts sur un calque = le rend Primary et
  ouvre le contrôle d'opacité ; glisser gauche/droite sur le canvas ajuste la transparence
  (si une sélection est active, l'effet ne s'applique qu'à la zone sélectionnée).
- **Two-finger Swipe Right for Alpha Lock** : glisser 2 doigts de gauche à droite sur un
  calque = verrouille sa transparence (Alpha Lock) ; tout nouveau trait n'affecte que les
  zones déjà peintes, les zones transparentes agissent comme un masque.
- **Two-finger Hold to Select Layer Contents** : tap-maintien 2 doigts sur un calque =
  sélectionne uniquement son contenu peint (les zones transparentes ne sont pas
  sélectionnées).

**Usage** : ces gestes évitent d'ouvrir les menus contextuels du panneau Layers pour les
opérations les plus fréquentes — fusionner deux esquisses, choisir plusieurs calques à
déplacer ensemble (Primary + Secondary) avant un Transform groupé, ajuster l'opacité d'un
calque d'ombre en le regardant réagir en direct, verrouiller la transparence d'un calque de
base pour le texturer sans déborder, ou récupérer juste le contenu peint d'un calque pour le
recolorer ailleurs.

**Effet des réglages** : Alpha Lock ne change rien tant qu'on ne peint pas dessus — il
restreint où la peinture peut ensuite s'appliquer (uniquement sur les pixels déjà opaques du
calque) ; l'opacité de calque (2-finger tap) affecte le rendu final de tout le calque, à
distinguer de l'opacité de la brosse qui n'affecte qu'un trait donné.

### Customize Gestures (personnaliser les gestes)

**Technique** : panneau **Gesture Controls** (Actions → Prefs → Gesture Controls) : la
plupart des raccourcis sont des bascules on/off, plusieurs raccourcis possibles pour une même
fonction, désactivation des fonctions peu utilisées. Un même raccourci ne peut pas être
assigné à deux fonctions différentes ; en cas de conflit, une icône d'avertissement jaune
clignote à côté de la fonction en conflit. (Détail complet du panneau : voir page
**Preferences → Gesture Controls** ci-dessous, dans la section Actions.)

**Usage** : à faire une fois, en début de prise en main, pour adapter les raccourcis à sa
façon de tenir l'iPad et le Pencil (ex. libérer le tap 1 doigt de la peinture pour QuickMenu
si on ne dessine qu'au Pencil).

**Effet des réglages** : chaque case cochée ajoute un déclencheur possible pour la fonction —
en cocher plusieurs pour une même fonction la rend accessible par plusieurs gestes ; désactiver
un raccourci libère cette combinaison de doigts pour une autre fonction.

**Images (page Gestures, toutes captures/icônes numérotées 01→31)** :
`interface-gestures/gestures/01…31-gestures.{jpg,png}` — les `.png` sont les pictogrammes de
mains (tap / pinch / swipe / hold) répétés à chaque geste, les `.jpg` les captures d'écran
annotées (Single Touch Companion, Layers panel).

---

## Accessibility — https://help.procreate.com/procreate/handbook/interface-gestures/accessibility

### Single Touch Gestures (renvoi)

**Technique** : renvoie vers Gestures → Single Touch Gestures Companion (déjà détaillé
ci-dessus) comme fonctionnalité d'accessibilité pour la mobilité réduite des mains.

**Usage** : voir la fiche Gestures → Single Touch Gestures Companion ci-dessus (même geste,
même panneau).

**Effet des réglages** : voir la fiche Gestures correspondante.

### VoiceOver

**Technique** : support natif iPadOS. Activation : **iPadOS Settings → Accessibility →
VoiceOver**. **On ne peut pas dessiner tant que VoiceOver est actif.** Raccourci recommandé :
**iPadOS Settings → Accessibility → Accessibility Shortcut → VoiceOver**, puis triple-clic sur
le bouton power/home pour bascule on/off ; si plusieurs raccourcis d'accessibilité sont
configurés, le triple-clic ouvre un panneau de choix où l'on tape VoiceOver.

**Usage** : activer VoiceOver pour naviguer les menus de Procreate au son (nommer les
boutons, lire les libellés) avant de le désactiver pour passer en mode dessin proprement dit
— d'où l'intérêt du raccourci triple-clic pour basculer vite entre les deux états sans
revenir dans les réglages iPadOS.

**Effet des réglages** : bascule binaire ; actif, bloque totalement le dessin (Paint/Smudge/
Erase inopérants) — à réserver à la phase de navigation dans les menus, jamais pendant le
tracé.

### Larger Accessibility Text (Dynamic Type)

**Technique** : support du Dynamic Type iPadOS. Réglage : **iPadOS Settings → Accessibility →
Display & Text Sizes → Larger Text**, activer **Larger Accessibility Sizes**, régler via le
curseur de taille de texte. À partir de **66 % ou plus**, les petits boutons deviennent
tap-and-hold pour afficher un pop-up agrandi (icône + nom du bouton) — concerne tout bouton
hors barre de navigation supérieure.

**Usage** : augmenter le curseur de taille de texte iPadOS puis, dans Procreate, utiliser le
tap-maintien sur les petits boutons peu lisibles pour confirmer leur fonction avant de les
taper réellement.

**Effet des réglages** : plus le pourcentage est élevé, plus les libellés/menus sont gros
(lisibilité accrue) ; au-delà de 66 %, le comportement des petits boutons change (pop-up
d'identification au lieu d'un tap direct) — un compromis lisibilité/rapidité à connaître avant
de pousser le curseur très haut.

### Color Cards (cartes couleur)

**Technique** : dans les Palettes, affiche des swatches plus grands + le nom de la couleur
sur chaque swatch. Aide les malvoyants et daltoniens. (Détail complet renvoyé à la section
Color → Palettes.)

**Usage** : activer Cards sur une palette de travail pour choisir une couleur par son **nom**
plutôt que par sa seule apparence — utile en équipe pour se référer à une teinte par son nom
exact plutôt que « le bleu un peu plus foncé ».

**Effet des réglages** : bascule d'affichage seulement — ne change aucune couleur, seulement
la taille des swatches et l'ajout du texte du nom sur chacun.

### Color Description Notifications (notifications de description de couleur)

**Technique** : affiche en haut de l'écran le nom de la couleur active à chaque changement
(via Eyedropper ou sélection d'un nouveau swatch dans Palettes). Activation :
**iPadOS Settings → Procreate → Color Description Notifications** (toggle).

**Usage** : activer avant une session de mélange de couleurs pour confirmer par le nom
(au lieu de l'œil seul) qu'on a bien sélectionné la teinte voulue après un coup d'Eyedropper.

**Effet des réglages** : bascule binaire, purement informative — n'affecte jamais la couleur
réellement appliquée, seulement l'affichage de son nom à l'écran.

**Images** : `interface-gestures/accessibility/05-accessibility.png`.

### Feedback Sounds (sons de retour)

**Technique** : sons d'alerte à certaines actions, pour signaler aux malvoyants qu'une saisie
a été correctement/incorrectement effectuée. Activation :
**iPadOS Settings → Procreate → Feedback sounds** (toggle).

**Usage** : activer pour confirmer à l'oreille qu'une action a bien été prise en compte
(utile si l'on regarde ailleurs que l'écran, ou en cas de gêne visuelle).

**Effet des réglages** : bascule binaire ; aucun effet sur le document, seulement un retour
sonore supplémentaire à chaque action reconnue/refusée.

### Tap Assistance – Initial Touch Location Support

**Technique** : fonctionnalité d'accessibilité iPadOS pour les tremblements : ne retient que
le **premier point de contact**, ignore les contacts suivants pendant le même geste. Il faut
l'activer **à la fois** dans les réglages iPadOS globaux **et** dans
**iPadOS Settings → Procreate → Tap Assistance - Initial Touch Location Support** pour
qu'elle s'applique dans Procreate.

**Usage** : à activer une fois pour toutes si des tremblements font que le premier tap sur un
bouton déclenche parfois un second contact parasite qui invalide le geste.

**Effet des réglages** : bascule binaire ; ignore tout contact ultérieur au premier pendant un
même geste — supprime les doubles-déclenchements involontaires, au prix d'une petite perte de
réactivité si l'on cherche à corriger volontairement la position d'un tap en cours de geste.

### Stroke Stabilization (stabilisation du trait) — réglages globaux

**Technique** : panneau **Actions → Preferences → Pressure & Smoothing**. Deux mécanismes
combinables :
- **Stabilization** — curseur (%). Moyenne glissante du tracé : plus la valeur est haute, plus
  les tremblements du trait sont lissés (trait plus droit/plus lisse). Effet dépendant de la
  vitesse du tracé (plus on dessine vite, plus le lissage agit).
- **Motion Filtering Amount** — curseur (%). Approche plus récente : au lieu de « moyenner »
  les tremblements comme Stabilization, **supprime entièrement** les écarts du tracé (adaptée
  aux tremblements de main).
- **Motion Filtering Expression** — curseur (%), actif seulement si Motion Filtering est
  activé ; réinjecte de l'expressivité dans un trait rendu trop lisse par le filtrage. Plus
  Motion Filtering est haut, moins Expression a d'effet.
- **Tip Attachment** — bascule on/off, **activée par défaut**, fonctionne avec Motion
  Filtering. **On** : le trait démarre et suit exactement la pointe du geste. **Off** : le
  point de départ est calculé par une moyenne de plusieurs points de départ (utile pour les
  tremblements qui empêchent de poser précisément le premier point).

**Visuel** : 4 curseurs/bascules dans un panneau dédié, capture annotée (points 1-4).

**Usage** : un artiste avec des tremblements légers commence par monter Stabilization
progressivement en traçant des lignes test sur un canvas vierge, jusqu'à trouver le niveau qui
lisse sans « retarder » trop le trait ; s'il a besoin de plus, il passe à Motion Filtering
Amount (effet plus radical), puis remonte un peu Motion Filtering Expression si le trait
devient trop mécanique/sans vie.

**Effet des réglages** : Stabilization haute = trait plus doux mais qui « traîne » derrière le
geste réel (latence perçue) ; Motion Filtering Amount haut = tremblements quasi supprimés mais
risque de perdre l'expressivité naturelle du poignet ; Motion Filtering Expression compense en
réintroduisant de la variation ; Tip Attachment **off** aide si le premier point posé est
souvent décalé/mal placé à cause des tremblements — cela moyenne plusieurs points de départ au
lieu de se fier au tout premier contact, au prix d'un début de trait légèrement moins précis
en position.

**Images** : présentes sur la page Preferences (voir plus bas, `actions-preferences/03…`).

### Brush Stabilization Settings (stabilisation par brosse)

**Technique** : les mêmes réglages de stabilisation sont assignables individuellement à
chaque brosse via **Brush Studio → Stabilization** (renvoi à la section Brushes du manuel).

**Usage** : réserver la stabilisation globale (ci-dessus) aux artistes en ayant besoin partout,
et préférer un réglage par brosse pour ne stabiliser que certaines brosses (ex. une brosse
d'encrage très stabilisée, une brosse de croquis rapide non stabilisée).

**Effet des réglages** : un réglage par brosse prime sur le comportement par défaut de cette
brosse spécifique sans toucher aux autres — permet de garder un geste naturel sur les brosses
d'esquisse tout en lissant uniquement les brosses de finition.

---

## Apple Pencil — https://help.procreate.com/procreate/handbook/interface-gestures/pencil

### Setup (mise en route)

**Technique** : aucune connexion applicative requise — dès l'appairage iPadOS du Pencil,
Procreate le reconnaît directement. Les brosses par défaut réagissent nativement à la
pression et à l'inclinaison (tilt) de l'Apple Pencil, et au squeeze / barrel roll de l'Apple
Pencil Pro.

**Usage** : appairer le Pencil une fois dans iPadOS, puis ouvrir Procreate et dessiner
directement — aucune étape d'appairage supplémentaire côté app.

**Effet des réglages** : rien à régler ici ; le comportement fin (quelle propriété du Pencil
pilote quel paramètre de brosse) se règle ensuite dans Brush Studio, brosse par brosse.

**Images** : `interface-gestures/pencil/02-pencil.png`.

### Properties (propriétés captées)

**Technique** : pression et inclinaison (variations minuscules détectées) ; sur Apple Pencil
Pro, en plus : **squeeze** (pression latérale) et **barrel roll** (rotation du corps du
stylet). Exemples d'association possibles dans Brush Studio : taille ↔ pression, opacité ↔
tilt, scatter ↔ tilt, changement de teinte ↔ pression, morphing entre deux textures selon
l'input du Pencil, teinte/forme ↔ barrel roll (Pro).

**Usage** : un artiste choisit dans Brush Studio quelle propriété du Pencil pilote quel
paramètre de la brosse active, en fonction de l'effet cherché (ex. taille liée à la pression
pour une brosse d'encrage expressive, opacité liée au tilt pour une brosse de crayon qui
s'estompe en couchant la pointe).

**Effet des réglages** : plus une propriété du Pencil est associée à un paramètre visuel
marqué (taille, opacité, teinte), plus le geste physique (appuyer, incliner, tordre) a un
impact visible sur le trait — à l'inverse, ne rien associer donne un trait à comportement
constant, indépendant du geste.

### Double-Tap Shortcut (raccourci double-tap, Pencil 2ᵉ gén.)

**Technique** : double-tap sur le côté du Pencil 2ᵉ génération. Options côté **iOS
Settings** : Switch Between Current Tool and Eraser (**par défaut**), Switch Between Current
Tool and Last Used, Show Color Palette, Off. Options côté **Procreate Gesture Controls** (se
substituent au réglage iOS si activées) : Toggle Drawing Assist, Invoke Eyedropper, Trigger
QuickShape, Invoke QuickMenu, Toggle Full Screen, Clear Layer, Invoke Copy Paste menu.
Désactivation totale : **Off** dans iOS Settings.

**Usage** : réglage par défaut (bascule vers la gomme) pratique pour l'esquisse/correction
rapide ; un artiste qui gomme peu mais bascule souvent d'outil (pinceau ↔ dernier outil) choisit
plutôt Switch Between Current Tool and Last Used.

**Effet des réglages** : un seul comportement actif à la fois (le double-tap n'a qu'une seule
fonction assignée) — choisir un réglage Procreate écrase le réglage iOS par défaut.

**Images** : `02-pencil.png`.

### App Pressure Sensitivity (courbe de sensibilité à la pression)

**Technique** : courbe personnalisable (voir détail complet dans la page Preferences,
section Actions, plus bas) pour adapter la réponse de Procreate à la pression réelle du
Pencil (grande plage dynamique native : il faut appuyer fort pour atteindre 100 %).

**Usage** : voir le détail pas-à-pas dans **Actions → Preferences → App Pressure
Sensitivity** ci-dessous (section Actions) — même réglage, décrit en profondeur là-bas.

**Effet des réglages** : voir la fiche Preferences correspondante.

### Scribble

**Technique** : intégration de Scribble (iPadOS 14+) : le Pencil écrit directement dans tout
champ texte/numérique de Procreate (nom de calque, pourcentages/nombres dans Brush Studio,
saisie dans Add Text). Tous les gestes Scribble s'appliquent (encercler pour sélectionner,
barrer pour supprimer, etc.).

**Usage** : renommer un calque ou saisir une valeur numérique (Brush Studio, Add Text) sans
faire apparaître le clavier virtuel — écrire directement au Pencil dans le champ, comme sur
papier.

**Effet des réglages** : fonctionnalité binaire dépendante de la version d'iPadOS (14+) ;
aucun réglage de sensibilité propre à Procreate, le comportement de Scribble est géré par
iPadOS.

### Hover (survol)

**Technique** : le curseur de brosse (forme, texture, tilt, azimuth) s'affiche en survol,
avant contact, pour Paint/Smudge/Erase. Prérequis : **iPadOS 16.1+**, **iPad Pro 12.9″
(6ᵉ gén.) ou 11″ (4ᵉ gén.) ou plus récent**, **Apple Pencil 2ᵉ gén. ou Apple Pencil Pro**.
Gestes dédiés d'ajustement taille/opacité : voir page Gestures → Hover Gestures.

**Usage** : approcher le Pencil du canvas avant de poser le trait pour vérifier la taille/
forme exacte de la brosse à l'endroit visé (utile pour un pinceau texturé large où le contour
réel diffère de la simple taille en pixels), puis ajuster taille/opacité par les gestes de
survol si besoin avant de poser le trait.

**Effet des réglages** : nécessite le matériel/logiciel compatible listé — sans eux, le
survol ne montre simplement aucun curseur (pas d'erreur, juste absence de l'aperçu).

**Images** : `02-pencil.png`.

### Squeeze (Apple Pencil Pro requis)

**Technique** : pression latérale du corps du stylet. Raccourcis assignables (**Actions →
Prefs → Gesture Controls**) : Trigger QuickShape, Invoke QuickMenu, Trigger Layer Select,
Trigger Eyedropper. Si tous désactivés côté Procreate, le squeeze retombe sur le réglage
**iPadOS** : Show Tool Palette → QuickMenu ; Switch between Current Tool and Eraser ;
Switch between Current Tool and Last Used (bascule entre les 2 derniers outils
paint/smudge/erase) ; Show Color Palette → panneau Couleur ; Show Ink Attributes → menu
Bibliothèque de brosses. Désactivation totale : **Off** dans iPadOS Settings.

**Usage** : un artiste qui aime rester en un seul geste choisit une fonction Procreate pour le
squeeze (ex. Trigger Eyedropper) afin de piocher une couleur sans lâcher le Pencil ni changer
de main.

**Effet des réglages** : une seule fonction active à la fois pour le squeeze — activer une
option Procreate désactive de fait le comportement iPadOS par défaut pour ce geste.

### Barrel roll (Apple Pencil Pro requis)

**Technique** : rotation du corps du Pencil, assignable dans **Brush Studio** à un ou
plusieurs comportements : **Stroke path → Jitter**, **Shape → Input style**, **Wet Mix →
Attack**, **Color dynamics → Color barrel roll**, **Apple Pencil → Barrel roll**. Barrel roll
sert aussi aux gestes twirl gauche/droite de l'outil **Liquify** — à activer via
**Actions → Prefs → Gesture controls → General → Rotate Liquify with Apple Pencil Pro**.

**Usage** : en calligraphie ou brosses orientées, tourner le Pencil entre les doigts pendant le
tracé pour faire pivoter la forme de la pointe en direct (effet plume/calligraphie) sans
changer d'outil ni de réglage à l'écran.

**Effet des réglages** : plus l'association barrel roll → paramètre est marquée (ex. `Shape →
Input style` fortement lié), plus une rotation même légère du Pencil change visiblement la
forme/couleur/taille du trait ; en Liquify, active le twirl gauche/droite au lieu d'affecter
une brosse.

---

## Keyboard Shortcuts — https://help.procreate.com/procreate/handbook/interface-gestures/keyboard

### Keyboard Connection (connexion clavier)

**Technique** : tout clavier compatible via Bluetooth ou le Smart Connector de l'iPad Pro.

**Usage** : appairer/brancher un clavier avant une session de retouche intensive — les
raccourcis remplacent alors une partie des gestes tactiles pour aller plus vite (Undo/Redo,
changement d'outil, nudge au pixel près).

**Effet des réglages** : simple connexion, rien à régler ; tous les raccourcis ci-dessous
deviennent disponibles dès qu'un clavier est détecté.

### Liste complète des raccourcis (par onglet de menu macOS-style)

**Technique** — reproduite verbatim (touches → action) :

- **Procreate** : `⌘ ,` Réglages Procreate (iPadOS Settings → Apps → Procreate) ·
  `⌘ H` Masquer Procreate · `⌥⌘ H` Masquer les autres apps ·
  `⌘ K` Ouvre le menu Actions (icône clé à molette).
- **File** : `⌘ O` Open (« ne fonctionne pas actuellement » — note du manuel) ; dans l'onglet
  File, « Open Recent » liste les fichiers récents de l'app Files pour les ajouter comme
  nouveaux canvases dans la Galerie.
- **Edit** : `⌘ Z` Undo · `⇧⌘ Z` Redo · `⌘ X` Cut (calque ou sélection) · `⌘ C` Copy ·
  `⌘ V` Paste · `⌘ A` Copy all (contenu visible sélectionné) · `⌘ J` Duplicate (calque/
  sélection, vers un calque au-dessus) · `⌘ D` Clear selection (désélectionner tout) ·
  `⌘⌫` Effacer tout le contenu du calque ou de la zone sélectionnée · `X` Basculer entre
  couleur actuelle et précédente (équivalent : tap-maintien sur la pastille couleur en haut
  à droite) · `🌐 D` Activer la Dictée · `🌐 E` Menu emoji (en saisie de texte).
- **Tools** : `B` Paint (ou ouvre Brushes si déjà actif) · `E` Erase (idem) ·
  `[` / `]` −5 % / +5 % taille de brosse · `⌘[` / `⌘]` −1 % / +1 % · `⇧[` / `⇧]` −10 % / +10 % ·
  `⌘ U` Ajustement Teinte/Saturation/Luminosité (calque ou sélection) ·
  `⌘ B` Ajustement Color Balance · `S` Selections · `V` Transform (avec, **en mode
  Transform** : flèches ▲▼◀► = déplacer le contenu d'1 pixel dans la direction) ·
  `L` Ouvrir Layers · `C` Ouvrir Colors ·
  `⌥` Activer le bouton Modify (carré entre les curseurs) sur iPadOS > 17 ·
  `M` idem sur iPadOS ≤ 17 · `Espace` Invoquer QuickMenu.
- **View** : `⌘ 0` Bascule plein écran (dans l'interface Procreate) ·
  `⌘ ;` Bascule la visibilité du Perspective Guide.
- **Window** : `⌘ W` Fermer Procreate complètement · `⌘ M` Minimiser ·
  `🌐 F` Plein écran (fenêtre occupe tout l'écran) · `⌃🌐 C` Centrer la fenêtre ·
  `⌃🌐 ◀ / ►` Aligner à gauche/droite · `⌃🌐 ▲ / ▼` Aligner en haut/bas ·
  `⌃⇧🌐 ◀ / ► / ▲ / ▼` Réarranger les fenêtres gauche-droite / haut-bas ·
  `⌥🌐 ◀` Déplacer Procreate en Slide Over (gauche ou droite, même raccourci noté deux fois
  dans le manuel source) · `🌐 \` Masquer Slide Over.

**Usage** : les raccourcis les plus utilisés en pratique sont `⌘Z`/`⇧⌘Z` (Undo/Redo),
`B`/`E`/`S`/`V` (changer d'outil sans lever la main du clavier), `[`/`]` (ajuster la taille de
brosse par petits paliers pendant qu'on regarde le canvas), et les flèches en mode Transform
pour un nudge au pixel près (retouche de mise en page fine).

**Effet des réglages** : les raccourcis `[`/`]` et leurs variantes `⌘`/`⇧` offrent 3 granularités
de la même action (±1 %, ±5 %, ±10 % de taille de brosse) — choisir la combinaison selon
l'ampleur de l'ajustement voulu, du plus fin au plus rapide.

### Shortcut access methods (accès aux raccourcis en mode fenêtré)

**Technique** : activer le mode Windowed (**Settings → Multitasking & Gestures → Windowed
Apps**), puis dans Procreate : **tap deux fois** sur la barre du haut, puis **glisser vers le
bas** pour faire apparaître la barre de menus (chaque onglet liste ses fonctions et
raccourcis ; l'onglet Help permet de rechercher une fonction/raccourci). Sur iPadOS < 26 :
maintenir la touche **CMD** pour afficher les raccourcis clavier.

**Visuel** : capture annotée (points 1-2) : « Set Procreate to Windowed » puis « Swipe
downwards to summon menu ».

**Usage** : pour retrouver le raccourci exact d'une fonction précise sans le connaître par
cœur, passer en mode Windowed, faire apparaître la barre de menus et chercher le mot-clé dans
l'onglet Help plutôt que de mémoriser toute la liste.

**Effet des réglages** : ne change aucun réglage — c'est une méthode de consultation, la
liste de raccourcis reste identique qu'on la consulte ainsi ou en maintenant CMD.

**Images** : `interface-gestures/keyboard/03-keyboard.png`.

---

## Copy Paste Menu — https://help.procreate.com/procreate/handbook/interface-gestures/copypaste

**Technique générale** : invocation par glissement de 3 doigts vers le bas sur le canvas ;
menu flottant à 6 boutons.

### Cut (couper)

**Technique** : retire le calque/la sélection du canvas et le place dans le presse-papiers
iPadOS ; collable ailleurs sur le même canvas, sur un autre canvas Procreate, ou dans une
autre app.

**Usage** : isoler un élément (avec Selections) puis Cut pour le retirer et le recoller
ailleurs, sur ce canvas ou un autre — équivalent d'un déplacement entre documents.

**Effet des réglages** : action destructive sur l'original (retiré du calque) tant qu'on n'a
pas encore collé — Undo la récupère si besoin avant de quitter le canvas.

### Copy (copier)

**Technique** : identique à Cut, sans retirer la sélection d'origine.

**Usage** : dupliquer un motif (ex. un élément récurrent d'un pattern) pour le coller plusieurs
fois à différents endroits sans retoucher l'original.

**Effet des réglages** : non destructif — l'original reste intact quel que soit le nombre de
Paste réalisés ensuite.

### Copy All (tout copier)

**Technique** : copie le contenu de **tous les calques visibles** en une seule image
aplatie (contrairement à Cut/Copy qui n'affectent qu'un calque).

**Usage** : récupérer un aperçu aplati de toute la composition pour le coller dans une autre
app (mail, notes) ou dans un nouveau calque de référence, sans avoir à exporter un fichier.

**Effet des réglages** : seuls les calques **visibles** (œil activé) sont inclus — masquer un
calque avant Copy All l'exclut du résultat aplati.

### Duplicate (dupliquer)

**Technique** : duplique le contenu du calque ou de la sélection active dans un **nouveau
calque**, en laissant l'original en place.

**Usage** : dupliquer un calque avant d'essayer un effet destructif (Adjustments, Liquify) pour
garder un filet de sécurité comparable sans dépendre uniquement de l'Undo.

**Effet des réglages** : crée toujours un **calque supplémentaire** (augmente le compte de
calques utilisés) — à surveiller si l'on approche du plafond de calques du canvas.

### Cut & Paste (couper-coller)

**Technique** : retire le contenu du calque/sélection actif de son calque d'origine et le
colle comme **nouveau calque**, en une seule action.

**Usage** : extraire un élément d'un calque partagé (ex. un objet dessiné parmi d'autres sur
le même calque) pour l'isoler sur son propre calque et pouvoir le retravailler/déplacer
indépendamment.

**Effet des réglages** : combine Cut + Paste en un geste — le contenu disparaît du calque
d'origine et réapparaît immédiatement en nouveau calque, sans étape de presse-papiers visible
à gérer soi-même.

### Paste (coller)

**Technique** : dépose le contenu coupé/copié ailleurs — sur le canvas courant, un autre
canvas, ou dans une autre app compatible (emails, chats…).

**Usage** : coller un élément recopié dans un autre canvas Procreate pour réutiliser un motif
d'une œuvre à l'autre, ou coller dans une app tierce pour partager rapidement un fragment.

**Effet des réglages** : le contenu collé arrive toujours comme **nouveau calque**, positionné
selon le contenu d'origine — à repositionner ensuite via Transform si besoin.

**Visuel (menu global)** : capture annotée à 6 points numérotés (1 par bouton).
**Images** : `interface-gestures/copypaste/01-copypaste.jpg` (capture annotée 1-6).

Note complémentaire : accès aussi possible sans le geste, via **QuickMenu** ou
**Actions → Add**.

---

## QuickMenu — https://help.procreate.com/procreate/handbook/interface-gestures/quickmenu

### Enable QuickMenu (activer QuickMenu)

**Technique** : menu radial personnalisable à 6 boutons. Activation d'un raccourci
d'invocation via **Actions → Prefs → Gesture controls → QuickMenu** (bascule sur le geste de
son choix). Recommandation du manuel pour les utilisateurs Pencil : Touch (tap) ou Squeeze
(Apple Pencil Pro).

**Usage** : première étape avant de pouvoir utiliser QuickMenu : choisir un geste
d'invocation (QuickMenu est **désactivé par défaut**), puis tester l'ouverture du menu radial
pour vérifier que le geste choisi ne rentre pas en conflit avec un autre raccourci déjà pris.

**Effet des réglages** : sans geste assigné, QuickMenu reste inaccessible — assigner Touch le
rend disponible d'un simple tap, assigner Squeeze (Pro) le rend disponible sans même lever le
doigt du Pencil.

**Images** : `interface-gestures/quickmenu/04-quickmenu.png`.

### Use QuickMenu (utiliser QuickMenu)

**Technique** : invoqué par Touch = tap 1 doigt ouvre le menu radial, reste ouvert jusqu'à
sélection d'un bouton. Technique recommandée : **touch-drag** — tap, maintenir, glisser vers
le bouton voulu, relâcher pour sélectionner (devient, avec l'habitude, un simple « flick »
dans la bonne direction).

**Usage** : au début, ouvrir QuickMenu et regarder l'écran pour choisir le bouton ; avec la
pratique, mémoriser la position des 6 boutons pour un « flick » direct sans même regarder,
gagnant en vitesse d'exécution en cours de dessin.

**Effet des réglages** : geste d'invocation seulement — l'action réelle dépend du bouton
choisi (voir Customize QuickMenu).

**Images** : `interface-gestures/quickmenu/06-quickmenu.png`.

### Customize QuickMenu (personnaliser les 6 boutons)

**Technique** : 6 boutons par défaut — **New Layer, Flip Horizontally, Copy, Merge Down,
Clear Layer, Flip Vertically**. Pour changer un bouton : invoquer QuickMenu, appui long sur
le bouton à modifier → menu **Set Action** → choisir dans la liste. **Liste complète des
actions assignables** (verbatim) : 2D Guide Visibility, Actual Size, Add Text, Adjustments,
Alpha Lock, Animation Assist, Clear Layer, Clipboard, Clone, Copy, Copy Canvas, Cut, Delete
Layer, Drawing Assist, Duplicate Layer, Dynamic Brush Scaling, Erase, Eyedropper, Fill Layer,
Fit to screen, Flip Horizontally, Flip Vertically, Full screen, Isometric Guide Visibility,
Layer Select, Layer Opacity, Liquify, Layer visibility, Merge Down, New Layer, Next Frame,
No Action, Onion Skin, Open Adjustments, Open Color Panel, Open Layers Panel, Page Assist,
Paint, Paste, Perspective Guide Visibility, Previous Brush, Previous Color, Previous Frame,
Project Canvas, QuickShape, QuickShape stroke, Recolor, Redo, Reference, Select Brush, Select
Layer Contents, Selection Tool, Single touch move, Single touch zoom, Smudge, Solo Visibility,
Symmetry guide Visibility, Transform tool, Undo. Les réglages personnalisés sont mémorisés
par Procreate.

**Usage** : repérer, sur une session de travail typique, les 6 actions les plus répétées (ex.
Eyedropper, Flip Horizontally pour vérifier la composition, Clear Layer, New Layer) et les
assigner aux 6 boutons pour éviter tout aller-retour dans les menus classiques.

**Effet des réglages** : chaque bouton ne peut porter qu'**une seule** action à la fois — en
changer un remplace l'action précédente sans affecter les 5 autres ; **No Action** laisse un
bouton vide (utile pour éviter un déclenchement accidentel sur un bouton dont on n'a pas
l'usage).

### QuickMenu Profiles (profils QuickMenu)

**Technique** : nombre illimité de profils (jeux de 6 boutons) créables. Création : invoquer
QuickMenu → tap le bouton central « QuickMenu 1 » → menu des profils → bouton **+** (haut
droit) = nouveau profil, les 6 boutons démarrant à **No Action** → appui long sur chaque
bouton pour l'assigner. Renommage : **double-tap** le titre d'un profil. Changement de
profil : tap le bouton central puis choisir le profil dans la liste.

**Usage** : créer un profil « Sketch » (avec Eyedropper, New Layer, Undo…) et un profil
« Color » (avec Adjustments, Recolor, Alpha Lock…) puis basculer de l'un à l'autre selon la
phase du travail, sans reconfigurer les boutons à chaque fois.

**Effet des réglages** : chaque profil est un jeu de 6 boutons **indépendant** — modifier un
bouton dans un profil n'affecte pas les autres profils ; le nombre de profils n'est pas
plafonné, seule leur gestion (les retrouver, les renommer) devient plus lourde si l'on en crée
beaucoup.

**Images** : `04-quickmenu.png`.

---

## Widgets — https://help.procreate.com/procreate/handbook/interface-gestures/widgets

### Procreate Widget (widget écran d'accueil)

**Technique** : widget iPadOS ajoutable à l'écran d'accueil, affichant la dernière œuvre
travaillée. Taper le widget **contourne la Galerie** et ouvre directement cette œuvre, prête à
continuer. Prérequis : **iPadOS 14+**.

**Usage** : ajouter le widget à l'écran d'accueil de l'iPad (long-press sur l'écran d'accueil
→ Add Widget → Procreate) pour reprendre une œuvre en cours en un tap, sans passer par la
Galerie.

**Effet des réglages** : pas de réglage — le widget affiche toujours la **dernière** œuvre
modifiée, il se met à jour automatiquement à chaque nouvelle session de travail.

**Images** : aucune sur cette page.

---

## Gallery — https://help.procreate.com/procreate/handbook/gallery

Page hub, sans réglage propre : résume les 5 sous-pages (Create, Preview, Organize, Import
and Share, File Types), détaillées ci-dessous.

**Technique** : « Create the perfect canvas for your project. Organize your Gallery your way
and discover how Procreate stores your artwork. Learn how to import images and share your
creations with the world. »

**Images** : aucune.

---

## Create — https://help.procreate.com/procreate/handbook/gallery/gallery-create

### Create a Canvas (créer un canvas)

**Technique** : bouton **+** en haut à droite de la Galerie ouvre le menu **New Canvas**.

**Visuel** : bouton **+**, coin supérieur droit de la Galerie.

**Usage** : premier geste de toute nouvelle œuvre — taper **+**, puis choisir un modèle
prédéfini (rapide) ou construire un Custom Canvas si aucun préréglage ne convient (voir
ci-dessous).

**Effet des réglages** : aucun réglage à ce stade, juste l'ouverture du menu.

**Images** : `gallery/gallery-create/02-gallery-create.png`.

### Canvas Templates (modèles de canvas prédéfinis)

**Technique** : liste de canvases prédéfinis dans le menu New Canvas : **Screen Size, Square,
4K** (haute résolution), **A4**, **4 × 6 Photo**, **US Paper**.

**Visuel** : liste de tuiles, geste swipe pour révéler les actions (voir ci-dessous).

**Usage** : choisir **Screen Size** pour un dessin numérique pur (réseaux sociaux, wallpaper),
**A4/US Paper** pour un document destiné à l'impression, **Square** pour un post Instagram,
**4 × 6 Photo** pour un tirage photo standard, **4K** pour un fond d'écran ou une illustration
haute résolution.

**Effet des réglages** : chaque modèle fixe d'un coup dimensions + DPI + profil colorimétrique
adaptés à son usage — un choix de modèle pertinent évite d'avoir à ajuster ces 3 paramètres
soi-même ensuite.

**Images** : `gallery/gallery-create/05-gallery-create.png`.

### Edit or Delete Presets (éditer/supprimer un modèle)

**Technique** : glisser à gauche (swipe) sur un modèle prédéfini révèle **Edit** et
**Delete**. Edit ouvre l'interface Custom Canvas (mêmes attributs que ci-dessous) et affiche
le nombre maximal de calques offert par ce gabarit.

**Usage** : un artiste qui utilise souvent un format non standard (ex. bannière de chaîne
YouTube) édite un préréglage existant proche puis l'enregistre sous ses propres dimensions,
pour ne plus avoir à les ressaisir à chaque nouveau projet.

**Effet des réglages** : éditer un préréglage ne modifie que ce préréglage (les canvases déjà
créés avec l'ancienne version ne changent pas rétroactivement) ; Delete retire définitivement
le préréglage de la liste.

### Create a Custom Canvas — Name (nom)

**Technique** : taper sur « Untitled Canvas » en haut de l'écran ouvre le clavier système
(ou saisie Scribble au Pencil) pour renommer le préréglage.

**Usage** : nommer le préréglage avant de le sauvegarder pour le retrouver facilement dans la
liste de New Canvas par la suite (ex. « Bannière YouTube », « BD A5 »).

**Effet des réglages** : purement descriptif, n'affecte ni les dimensions ni le rendu — juste
le libellé affiché dans la liste des préréglages.

### Dimensions (dimensions)

**Technique** : taper sur la valeur (Width / Height / DPI) ouvre un clavier numérique. La
taille du canvas modifie le nombre maximal de calques disponibles (canvas plus grand = moins
de calques ; plus petit = plus de calques). Plage : de **1×1 pixel** jusqu'à **16K** dans un
sens, selon le modèle d'iPad. Unité de mesure sélectionnable : **millimètres, centimètres,
pouces ou pixels** via les boutons à gauche du clavier numérique.

**Usage** : régler la taille selon la destination finale : petite (écran, réseaux sociaux) =
plus de calques disponibles et fichier plus léger ; grande (impression, affiche) = moins de
calques mais plus de détail exploitable en zoom/impression.

**Effet des réglages** : c'est l'arbitrage central du canvas — **taille ↑ = calques
disponibles ↓** (contrainte matérielle de mémoire) ; choisir la taille minimale suffisante
pour l'usage final maximise la marge de manœuvre en calques pendant tout le projet.

### Color Profile (profil colorimétrique, à la création)

**Technique** : **RGB** (mélange rouge/vert/bleu, adapté à l'écran) vs **CMYK** (cyan/
magenta/jaune/noir, adapté à l'impression professionnelle). **17 profils** pré-chargés ;
profils par défaut : **Display P3** et **Generic CMYK Profile**. Bouton **Import** pour
ajouter ses propres profils ICC. Remarque : un canvas Display P3 permet des verts/rouges/
oranges plus saturés.

**Usage** : choisir RGB (Display P3 par défaut) pour une œuvre destinée à l'écran (web, réseaux
sociaux, jeux) ; choisir un profil CMYK si l'artiste sait déjà que le fichier ira chez un
imprimeur professionnel qui demande ce mode de couleur.

**Effet des réglages** : Display P3 = gamme de couleurs élargie (verts/rouges/oranges plus
vifs) mais couleurs qui peuvent légèrement changer d'apparence une fois converties pour
l'impression ; CMYK = rendu plus proche du résultat imprimé final, au prix d'une gamme de
couleurs plus restreinte à l'écran. « En cas de doute, garder le réglage par défaut » est la
recommandation du manuel.

### Time-lapse Settings (réglages du time-lapse, à la création du canvas)

**Technique** : réglages **par canvas** (pas globaux). **Résolution** : de 1080p à 4K complet.
**Qualité d'enregistrement** : de **Low** (fichier plus petit, adapté au partage) à
**Lossless** (qualité parfaite, fichier plus lourd). **HEVC** : compression vidéo avancée,
autorise un **canal alpha exportable** (fond transparent) — nécessite un profil couleur
**sRGB IEC61966-2.1** pour exporter un time-lapse à fond transparent ; support pas encore
universel.

**Usage** : avant de commencer à peindre, décider si la vidéo du processus sera partagée
(réseaux sociaux, tutoriel) ou seulement gardée en interne : dans le premier cas régler une
résolution/qualité raisonnable pour un partage facile (1080p, Good/Better) ; pour un rendu
professionnel ou un montage ultérieur, choisir 4K + Lossless dès la création (**ces réglages
ne peuvent plus changer une fois le canvas créé**, seulement avant). Pour un time-lapse à
poser plus tard sur un fond personnalisé en montage vidéo, activer HEVC ET régler le profil
couleur sur **sRGB IEC61966-2.1** dès cette étape, afin de garder un canal alpha exploitable
à l'export.

**Effet des réglages** : **résolution** ↑ = vidéo plus nette mais fichier plus lourd et export
plus long ; **qualité Low→Lossless** = arbitrage taille de fichier contre fidélité (artefacts
de compression visibles en Low, surtout sur des dégradés/aplats larges) ; **HEVC on** = fichier
plus léger à qualité égale et seul moyen d'obtenir un fond transparent à l'export, mais
compatibilité de lecture plus limitée (format encore récent) que les formats classiques.

### Canvas Properties (propriétés du canvas)

**Technique** : couleur de fond par défaut du préréglage, ou choix de garder le fond masqué
(caché/transparent).

**Visuel (Custom Canvas)** : capture annotée à 5 points (Name, Dimensions, Color profile,
Time-lapse settings, Canvas properties).

**Usage** : régler une couleur de fond neutre (gris moyen, par exemple) pour juger les
couleurs de l'œuvre sans l'effet d'un fond blanc ou noir qui fausse la perception du contraste
; masquer le fond si l'export final doit être transparent (logo, sticker, superposition).

**Effet des réglages** : le fond choisi ici n'est qu'un **calque de fond visuel par défaut** —
il reste modifiable à tout moment depuis le panneau Layers ; « fond masqué » n'est pas
supprimé, juste rendu invisible/transparent au rendu et à l'export.

---

## Preview — https://help.procreate.com/procreate/handbook/gallery/gallery-preview

### Pinch to Preview (pincer pour prévisualiser)

**Technique** : pincer vers l'extérieur (écarter les doigts) sur une vignette d'œuvre ouvre
un aperçu plein écran. En mode Preview : pincer vers l'intérieur = fermer ; tap = affiche les
flèches de navigation Galerie ; double-tap = ouvre le canvas.

**Usage** : geste de consultation rapide sans quitter la Galerie — juger une œuvre en plein
écran avant de décider de l'ouvrir pour de vrai, ou simplement montrer une pièce à quelqu'un
sans risquer d'y toucher (le mode Preview n'autorise aucune modification).

**Effet des réglages** : aucun réglage — bascule d'affichage entre vignette et plein écran.

**Images** : `gallery/gallery-preview/02-gallery-preview.png`.

### Hover to Preview (survol Pencil pour prévisualiser)

**Technique** : survoler une vignette au Pencil déclenche un aperçu animé interactif — pour
une œuvre Procreate : lecture d'un Time-lapse ; pour une animation Animation Assist : lecture
de l'animation ; pour un fichier 3D : rotation sur plateau tournant virtuel. Prérequis :
**iPadOS 16.1+**, **iPad Pro 12.9″ (6ᵉ gén.) ou 11″ (4ᵉ gén.)**, **Apple Pencil 2ᵉ gén.**

**Usage** : survoler plusieurs vignettes à la suite pour se remémorer rapidement le contenu/
l'évolution de chaque œuvre (mini time-lapse) sans avoir à ouvrir chacune individuellement.

**Effet des réglages** : le type de contenu prévisualisé dépend automatiquement du type de
fichier (Procreate = time-lapse, Animation Assist = boucle animée, 3D = rotation) — rien à
choisir, l'aperçu s'adapte seul.

### Preview by Selection (aperçu par sélection multiple)

**Technique** : bouton **Select** dans la barre d'outils Galerie → mode sélection (petit
cercle à côté de chaque nom d'œuvre, tap pour cocher). Bouton **Preview** = parcourt
uniquement les œuvres sélectionnées, en commençant par la plus haute de la Galerie/du Stack.

**Usage** : cocher un sous-ensemble d'œuvres (ex. celles d'une même série) pour les
prévisualiser à la suite, sans faire défiler toute la Galerie entre chaque œuvre choisie.

**Effet des réglages** : restreint le parcours de navigation (Swipe/Tap ci-dessous) à la seule
sélection — les œuvres non cochées sont ignorées lors du défilement.

**Images** : `gallery/gallery-preview/04-gallery-preview.png`.

### Swipe or Tap through artworks (naviguer par glissement/tap)

**Technique** : glisser gauche/droite = passe à l'œuvre suivante/précédente. Un tap fait
apparaître/disparaître les flèches de navigation ; on peut aussi taper les bords gauche/droit
du canvas sans les flèches visibles. En mode Select actif, ne parcourt que la sélection.

**Usage** : parcourir tout un dossier/Stack d'un geste continu pour repérer une œuvre précise
sans revenir à la grille de vignettes entre chaque image.

**Effet des réglages** : masquer les flèches (tap) libère l'écran pour la vue plein écran ;
les rafficher aide à la navigation précise quand on cherche une œuvre spécifique dans une
longue liste.

### Open from Preview (ouvrir depuis l'aperçu)

**Technique** : **double-tap** (1 doigt, rapide) sur l'image d'aperçu = charge le canvas et
permet de peindre immédiatement.

**Usage** : enchaîner la consultation et l'ouverture en un seul geste (Pinch to Preview puis
double-tap) au lieu de fermer l'aperçu et rouvrir l'œuvre depuis la grille.

**Effet des réglages** : passe directement du mode consultation (lecture seule) au mode
édition (dessin actif) — à partir de là, toute action dessine réellement sur le canvas.

**Images** : `gallery/gallery-preview/06-gallery-preview.png`.

---

## Organize — https://help.procreate.com/procreate/handbook/gallery/gallery-organize

### Share, Duplicate, Delete (partager/dupliquer/supprimer une vignette)

**Technique** : glisser une vignette **vers la gauche** révèle 3 actions : **Share**,
**Duplicate**, **Delete**. Attention : la suppression est **définitive, non annulable**.

**Usage** : geste de tri au fil de l'eau — glisser sur une vignette pour partager une œuvre
finie, la dupliquer avant un essai risqué (variante de couleurs à tester sans perdre
l'original), ou supprimer un brouillon devenu inutile.

**Effet des réglages** : Duplicate crée une copie **indépendante** (modifier la copie ne
touche pas l'original) ; Delete retire l'œuvre **sans corbeille ni confirmation supplémentaire
au-delà de l'avertissement** — à réserver aux œuvres dont on est sûr de ne plus avoir besoin.

**Images** : `gallery/gallery-organize/02-gallery-organize.png`.

### Bulk Actions (actions groupées)

**Technique** : bouton **Select** = mode sélection multiple (coche bleue sur les vignettes
choisies) ; barre d'outils alors disponible pour **Share, Duplicate, Delete**, ou combiner la
sélection en un nouveau **Stack**. Astuce de sélection rapide : en mode Select, glisser
légèrement le doigt à travers plusieurs vignettes pour toutes les cocher d'un coup.
Réorganisation groupée : tap-maintien sur une vignette pour « ramasser » tout le groupe
sélectionné puis glisser vers l'emplacement voulu.

**Usage** : faire le ménage périodique de la Galerie — sélectionner tous les brouillons d'une
série pour les regrouper en Stack d'un coup, ou sélectionner et supprimer plusieurs essais
ratés en une seule confirmation au lieu de répéter le geste de swipe sur chacun.

**Effet des réglages** : les actions groupées s'appliquent identiquement à **toutes** les
œuvres cochées — utile pour la cohérence (même action partout) mais à vérifier avant de
confirmer un Delete groupé, puisqu'il n'y a pas de retour en arrière.

**Images** : `gallery/gallery-organize/04-gallery-organize.png`.

### Rearrange Artwork (réarranger la Galerie)

**Technique** : tap-maintien sur une vignette pour la sortir de la grille, glisser vers
l'emplacement voulu puis relâcher. Déplacer plusieurs éléments à la fois : après avoir
« ramassé » un canvas, taper sur d'autres canvases pour les ajouter au groupe déplacé.

**Usage** : ranger la Galerie par ordre de priorité (travaux en cours en premier) ou par
thème, en déplaçant les vignettes à la main plutôt que de subir l'ordre chronologique par
défaut.

**Effet des réglages** : l'ordre manuel ainsi défini est mémorisé par Procreate — il persiste
tant qu'on ne redéplace pas les vignettes soi-même.

**Images** : `gallery/gallery-organize/02-gallery-organize.png` (même illustration que
Share/Duplicate/Delete).

### Rotate artwork (pivoter une vignette)

**Technique** : maintenir **2 doigts** sur la vignette et tourner jusqu'à l'orientation
voulue — corrige les aperçus de travers ou à l'envers.

**Usage** : corriger l'aperçu d'une œuvre importée à l'envers (photo prise en mauvais sens,
scan) sans avoir à l'ouvrir puis utiliser Flip Canvas.

**Effet des réglages** : ne change que l'**aperçu/la vignette** dans la Galerie (orientation
d'affichage) — à ne pas confondre avec Flip Canvas (Actions → Canvas) qui, lui, modifie
réellement le contenu du canvas.

**Images** : `gallery/gallery-organize/07-gallery-organize.png`.

### Rename artwork (renommer une œuvre)

**Technique** : chaque vignette affiche un titre sous elle (par défaut **« Untitled
Artwork »**). Taper le titre ouvre le clavier pour le modifier.

**Usage** : renommer dès la création plutôt que de laisser s'accumuler des « Untitled Artwork »
indistincts, surtout si la Galerie contient beaucoup de projets similaires.

**Effet des réglages** : purement descriptif ; ce nom est aussi celui qui apparaît dans
Canvas Information → Artwork Title et dans les noms de fichiers à l'export si l'app de
destination l'utilise.

**Images** : `02-gallery-organize.png`.

### Stacks (piles) — Create a Stack (créer une pile)

**Technique** : deux méthodes — (1) mode Select : cocher plusieurs œuvres puis taper le
bouton **Stack** ; (2) glisser-déposer : faire glisser une vignette au-dessus d'une autre (la
vignette cible devient bleue) puis relâcher pour fusionner les deux en une pile.

**Usage** : regrouper une série d'études, les variantes d'un même projet, ou toutes les œuvres
d'un client dans une seule pile pour garder la grille principale de la Galerie lisible.

**Effet des réglages** : un Stack n'altère aucune œuvre qu'il contient — c'est un simple
regroupement visuel/organisationnel, réversible (voir Moving artwork out of a Stack).

### Adding artwork to a Stack (ajouter une œuvre à une pile existante)

**Technique** : même geste de drag-and-drop, mais il faut maintenir la vignette **un instant
de plus** jusqu'à ce que la pile clignote deux fois en bleu ; la pile s'ouvre alors pour
laisser déposer l'œuvre à l'endroit choisi parmi les vignettes internes. Le dépôt groupé est
possible via les actions en masse.

**Usage** : ranger une nouvelle œuvre dans un Stack thématique existant au fur et à mesure
qu'elle est terminée, plutôt que d'attendre d'en avoir plusieurs à regrouper d'un coup.

**Effet des réglages** : le double clignotement bleu est le seul signal distinguant « fusionner
en nouveau Stack » (une seule pulsation, œuvre sur œuvre) de « ajouter à ce Stack existant »
(deux pulsations) — un temps de maintien trop court risque de déclencher le mauvais geste.

### Moving artwork out of a Stack (sortir une œuvre d'une pile)

**Technique** : taper la pile pour l'ouvrir, « ramasser » une ou plusieurs œuvres puis, d'un
autre doigt, taper le bouton retour **« ‹ Stack »** en haut à gauche de la barre d'outils
pour les redéposer dans la Galerie. Alternative : glisser directement les éléments sur ce
bouton retour.

**Usage** : sortir une œuvre d'un Stack devenu trop encombré, ou n'appartenant plus vraiment
au regroupement thématique d'origine.

**Effet des réglages** : l'œuvre retrouve sa place parmi les vignettes de premier niveau de la
Galerie ; si le Stack ne contient plus qu'une seule œuvre après ce retrait, il **redevient une
vignette simple** (le Stack disparaît automatiquement).

### Rename a Stack (renommer une pile)

**Technique** : toute pile s'appelle **« Stack »** par défaut ; renommage identique à une
œuvre (taper le titre → clavier).

**Usage** : renommer chaque Stack selon son thème (« Portraits 2026 », « Commandes client X »)
dès sa création pour garder la Galerie navigable une fois qu'elle contient plusieurs piles.

**Effet des réglages** : purement descriptif, aucun effet sur le contenu ou l'ordre des
œuvres à l'intérieur du Stack.

---

## Import and Share — https://help.procreate.com/procreate/handbook/gallery/gallery-import-share

### Import Images from Files (importer depuis Fichiers)

**Technique** : bouton **Import** (menu Galerie, haut droit) ouvre l'app Files ; naviguer
jusqu'au dossier puis taper le fichier à importer.

**Usage** : récupérer un fichier stocké sur iCloud Drive, un serveur réseau ou une clé USB
connectée (tout emplacement visible dans Files) pour le faire entrer dans Procreate comme
nouveau canvas.

**Effet des réglages** : crée un **nouveau canvas** dimensionné sur l'image importée (pas
d'ajout dans une œuvre existante) — pour ajouter l'image dans un canvas déjà ouvert, utiliser
plutôt Actions → Add → Insert a file.

**Images** : `gallery/gallery-import-share/02-gallery-import-share.png`.

### Drag and Drop Images from Files (glisser-déposer depuis Fichiers)

**Technique** : maintenir un fichier pour le « ramasser » et le glisser dans Procreate ; une
fois un premier fichier ramassé, taper d'autres fichiers pour les ajouter à la pile et tout
importer en une fois.

**Usage** : en Split View (Files + Procreate côte à côte), glisser plusieurs fichiers d'un
coup pour créer plusieurs nouveaux canvases en une seule manipulation, plus rapide que des
imports un par un.

**Effet des réglages** : chaque fichier de la pile devient un **canvas séparé**, pas des
calques d'un même canvas (contrairement à l'import de PDF multi-page, voir ci-dessous).

### Import PDF from Files (importer un PDF)

**Technique** : même bouton **Import**. Spécificité PDF multi-page : **chaque page est
placée sur son propre calque**, et une timeline apparaît en bas de l'écran pour naviguer entre
les pages. Le rendu **rasterise** tout vecteur/texte du PDF ; tout fond blanc de page importe
en **transparent** (le fond par défaut de Procreate étant blanc, le rendu visuel reste
identique au PDF d'origine).

**Usage** : importer un scénario de BD ou un document annoté en PDF pour le corriger/dessiner
par-dessus page par page, en utilisant la timeline pour naviguer entre les pages comme dans
Page Assist.

**Effet des réglages** : la rasterisation du texte/vecteurs est **irréversible** — un PDF
contenant du texte éditable devient de simples pixels une fois importé ; le fond transparent
(sur fond blanc d'origine) permet de superposer proprement un calque de dessin par-dessus
sans qu'un blanc opaque ne masque quoi que ce soit en dessous.

**Images** : `gallery/gallery-import-share/04-gallery-import-share.png`.

### Drag and Drop PDF from Files (glisser-déposer un PDF)

**Technique** : identique au glisser-déposer d'image (maintenir, glisser, ajouter d'autres
fichiers à la pile avant de tout déposer).

**Usage** : mêmes cas d'usage que l'import PDF classique, mais en partant de Files affiché en
Split View plutôt que du bouton Import.

**Effet des réglages** : identique à Import PDF from Files (une page = un calque, rasterisé).

### Import Images from Photos (importer depuis Photos)

**Technique** : bouton **Photo** (menu Galerie, haut droit) ouvre l'app Photos ; taper l'image
à importer.

**Usage** : démarrer une étude d'après photo (référence de pose, paysage) en l'important
directement comme premier calque du nouveau canvas.

**Effet des réglages** : crée un nouveau canvas dimensionné sur la photo importée.

### Drag and Drop Images from Photos (glisser-déposer depuis Photos)

**Technique** : taper une photo pour la ramasser, glisser dans Procreate ; ajout d'autres
photos à la pile en les tapant avant de relâcher.

**Usage** : en Split View (Photos + Procreate), glisser plusieurs photos d'une pellicule pour
créer rapidement plusieurs canvases de référence.

**Effet des réglages** : chaque photo devient un canvas séparé, comme pour le glisser-déposer
depuis Files.

### Share a Single Image (partager une œuvre)

**Technique** : glisser une vignette à gauche pour révéler le bouton **Share**, taper pour
choisir format de fichier + destination.

**Usage** : geste le plus direct pour envoyer une œuvre terminée à un client/sur les réseaux
sans ouvrir le canvas — choisir le format adapté à la destination (voir la page **Share**,
section Actions, pour le détail de chaque format).

**Effet des réglages** : le format choisi à cette étape détermine la fidélité du résultat
(voir Share → Procreate/PSD/PDF/JPEG/PNG/TIFF plus bas pour l'arbitrage qualité/poids/
compatibilité de chacun).

**Images** : `04-gallery-import-share.png`, puis `02-gallery-import-share.png`.

### Share Multiple Images (partage multiple)

**Technique** : bouton **Select** → mode sélection (coche bleue) → bouton **Share** (haut
droit de la Galerie) = partage groupé dans le format choisi.

**Usage** : envoyer un lot d'œuvres d'un coup (portfolio, livraison de commande à plusieurs
pièces) plutôt que de répéter le partage œuvre par œuvre.

**Effet des réglages** : le même format s'applique à **toutes** les œuvres sélectionnées — pas
de format différent par œuvre dans un même geste de partage groupé.

**Images** : `04-gallery-import-share.png`.

### Drag and Drop (export par glisser hors de Procreate)

**Technique** : glisser une œuvre hors de Procreate vers une autre app = export direct. Le
format est déterminé par l'app de destination ; à défaut de format requis, export par défaut
en **.procreate** ou **PNG** — personnalisable dans les Advanced Settings (voir section
Actions → Help ci-dessous, réglage **Drag and Drop Export**).

**Usage** : glisser directement une vignette de la Galerie vers Files, Photos, ou une autre
app en Split View, sans passer par le menu Share — le plus rapide pour un export ponctuel vers
une app déjà ouverte à l'écran.

**Effet des réglages** : régler à l'avance **Preferred file format** / **Preferred image
format** (Advanced Settings) évite d'avoir à choisir un format à chaque glisser-déposer — le
format par défaut s'applique alors automatiquement.

### iPadOS Sharing (partage système)

**Technique** : Procreate utilise le système de partage iPadOS natif — AirDrop, AirPrint, ou
toute app/service fournissant une « document extension ».

**Usage** : choisir AirDrop pour envoyer instantanément à un autre appareil Apple à proximité,
AirPrint pour imprimer directement, ou toute autre app installée qui apparaît dans la feuille
de partage système.

**Effet des réglages** : les apps disponibles dans cette feuille de partage varient selon ce
qui est installé sur l'iPad — aucun réglage Procreate ne les ajoute/retire, c'est géré par
iPadOS.

**Images** : `04-gallery-import-share.png`.

### Files App and Finder / macOS (export vers Mac)

**Technique** : export vers **Files app** (ex. iCloud Drive, ou « On My iPad ») puis
accessible via Finder ou Files sur un autre appareil. Sur macOS pré-Catalina : passage
possible par **iTunes** (retiré depuis Catalina) — connecter l'iPad en USB, le sélectionner
dans Finder, onglet **Files** → dossier **Pocket** (contient Fonts, ACC, Inbox) ; partager
puis choisir **iTunes** comme destination fait apparaître les fichiers dans le dossier
Procreate du Mac.

**Usage** : sauvegarder ou transférer un fichier `.procreate` volumineux vers un Mac pour
archivage ou traitement dans un autre logiciel, via iCloud Drive (sans câble) ou USB (sur
Mac pré-Catalina).

**Effet des réglages** : choisir **On My iPad** garde le fichier local uniquement (pas de
synchronisation) ; choisir **iCloud Drive** le rend accessible depuis tout appareil Apple
connecté au même compte iCloud, au prix de l'espace de stockage cloud utilisé.

---

## File Types — https://help.procreate.com/procreate/handbook/gallery/gallery-file-types

### Procreate Format (.procreate)

**Technique** : format natif propre à Procreate. Avantages listés : chargement plus rapide et
poids réduit sur l'iPad ; partage facile entre artistes Procreate ; **sauvegarde automatique
continue** pendant le dessin (pas de bouton « enregistrer ») ; stocke aussi les **données
vidéo du Time-lapse** à l'intérieur du fichier image (rejouable/partageable ensuite).

**Usage** : format à utiliser par défaut pour tout travail en cours ou tout archivage — c'est
le seul qui garde 100 % de la modifiabilité (calques, masques, effets, historique visuel du
Time-lapse). Ne passer aux autres formats qu'au moment de la livraison finale.

**Effet des réglages** : aucun réglage propre ; le poids du fichier grandit avec le nombre de
calques, la taille du canvas et la durée du Time-lapse embarqué.

### File Types for Import (formats importables)

**Technique** — liste verbatim : **.procreate, PSD, JPEG, PNG, TIFF, GIF, PDF, MP4, HEVC,
HEIC, OBJ** (projets 3D), **USDZ** (projets 3D). Import vidéo : chaque frame est rendue dans
**Animation Assist**, jusqu'à la limite de calques maximale de l'iPad utilisé.

**Usage** : choisir le format d'import selon la source — PSD pour continuer un travail
Photoshop avec ses calques, une vidéo (MP4/HEVC) pour transformer un clip existant en
animation frame-by-frame éditable dans Animation Assist, OBJ/USDZ pour démarrer une peinture
3D.

**Effet des réglages** : importer une vidéo longue peut **dépasser le plafond de calques** de
l'iPad utilisé (chaque frame = un calque) — sur un modèle avec peu de mémoire, seules les
premières frames jusqu'à la limite seront rendues.

### File Types for Export (formats exportables)

**Technique** : tous les formats listés ci-dessus **sauf HEIC**. Export possible aussi par
calque : **PNG** (un fichier par calque) et **PNG animé**. Import PSD : préserve calques
verrouillés, groupes de calques, filtres compatibles et blend modes ; rasterise et importe
les calques vectoriels/texte.

**Usage** : voir le détail complet de chaque format d'export (quand choisir Procreate/PSD/
PDF/JPEG/PNG/TIFF, et les options d'export par calque) dans la page **Share**, section
Actions, plus bas — c'est là que chaque format et ses options sont détaillés en profondeur.

**Effet des réglages** : le choix du format détermine ce qui est préservé (calques, qualité,
transparence, compatibilité logicielle) — voir la page Share pour l'arbitrage complet.

---

## Actions — https://help.procreate.com/procreate/handbook/actions

Page hub (menu Actions, icône **clé à molette** en barre du haut), sans réglage propre :
résume les 8 onglets détaillés ci-dessous — **Interface, Add, Canvas, Share, 3D, Video,
Preferences (Prefs), Help**.

**Images** : aucune.

---

## Interface — https://help.procreate.com/procreate/handbook/actions/actions-interface

### Actions Button (bouton Actions)

**Technique** : icône **clé à molette** dans la barre de menu du haut ; tap = ouvre le menu
Actions.

**Usage** : point d'entrée systématique vers tout ce qui n'est pas peindre directement —
réflexe à prendre pour insérer, exporter, régler l'interface ou accéder à l'aide.

**Effet des réglages** : ouvre un menu, aucun réglage propre.

**Images** : `actions/actions-interface/02-actions-interface.png`.

### Actions Menu Tabs (les 6 onglets du menu Actions)

**Technique** — une rangée de boutons en haut du menu Actions le divise en 6 onglets :
- **Add** : insérer fichiers/photos/texte, copier tout le canvas, cut/copy/paste.
- **Canvas** : Crop/Resize/Flip, infos techniques détaillées, Drawing Guides, Animation
  Assist.
- **Share** : export .procreate/JPG/TIFF (haute qualité)/PSD (calques Adobe® Photoshop®)/PDF/
  PNG (transparence), + export par calque (PDF multi-page, dossier de PNG, GIF/PNG/MP4
  animé).
- **Video** : bascule on/off du Time-lapse, aperçu, export intégral ou 30 s.
- **Prefs** : Light/Dark, orientation gauche/droite, emplacement iCloud/On My iPad des
  bibliothèques de brosses, curseur de brosse visible, projection sur second écran, délai de
  l'Undo rapide, visibilité du masque de sélection, réponse à la pression du Pencil, connexion
  d'un nouveau stylet, panneau Gesture Control.
- **Help** : liens support, site Portfolio, vidéos « Learn to Procreate », restauration
  d'achats, Advanced Settings iPad, avis App Store.

**Visuel** : capture annotée à 6 points (1 par onglet).

**Usage** : naviguer les 6 onglets dans l'ordre logique d'un projet — Add pour démarrer/
enrichir, Canvas pour le format et les guides, Share/Video pour la livraison, Prefs pour le
confort de travail, Help en dernier recours.

**Effet des réglages** : onglets de navigation seulement — chaque détail de réglage est propre
à sa page dédiée (voir Add/Canvas/Share/Video/Preferences/Help ci-dessous).

---

## Add — https://help.procreate.com/procreate/handbook/actions/actions-add

### Insert a File (insérer un fichier)

**Technique** : **Actions → Add → Insert a file** ouvre l'app Files (dossier récents +
navigation complète). Formats acceptés : **PNG, JPEG, PSD**. Un PSD importé ainsi est
**aplati** (pour préserver ses calques, passer par **Gallery Import**).

**Visuel** : capture annotée à 3 points (Insert a File / Insert a Photo / Take a Photo).

**Usage** : ajouter une référence, une texture ou un élément externe dans un canvas **déjà
ouvert** (à la différence de l'import Galerie qui crée un nouveau canvas) — ex. glisser une
photo de texture sur un calque dédié pendant qu'on peint.

**Effet des réglages** : le fichier arrive comme **nouveau calque** dans le canvas courant,
à sa taille native (à recadrer/redimensionner ensuite avec Transform si besoin) ; un PSD
importé ici perd toujours ses calques (aplati), contrairement à un import depuis la Galerie.

### Insert a Photo (insérer une photo)

**Technique** : **Actions → Add → Insert a photo** ouvre l'app Photos. Mêmes formats/
limitation PSD que ci-dessus.

**Usage** : insérer une photo de référence directement depuis la pellicule pendant une
session de dessin (ex. photo de pose prise plus tôt) sans quitter le canvas en cours.

**Effet des réglages** : identique à Insert a File — nouveau calque, PSD toujours aplati.

### Take a Photo (prendre une photo)

**Technique** : **Actions → Add → Take a photo** ouvre l'appareil photo de l'iPad ; taper
**Use Photo** l'ajoute directement au canvas ouvert.

**Usage** : capturer une référence sur l'instant (objet réel, expression du visage, texture
d'un matériau) sans quitter Procreate ni jongler avec l'app Appareil photo séparément.

**Effet des réglages** : la photo arrive en nouveau calque à sa résolution native — sur un
canvas plus petit que la photo, elle apparaîtra surdimensionnée et nécessitera un
redimensionnement via Transform.

### Insert a File / Photo / Take a Photo as a Private Layer (calque privé)

**Technique** : un **calque privé** n'apparaît ni dans les aperçus de Galerie ni dans les
exports Time-lapse (mais se comporte comme un calque normal en tout le reste). Accès : dans
**Actions → Add**, glisser l'onglet concerné (Insert a file / Insert a photo / Take a Photo /
Paste) **vers la gauche** pour révéler le bouton gris équivalent « private ». Limite :
impossible d'importer un **PSD en calques** comme calque privé (toujours aplati). Le calque
créé porte la mention **« Private »** sous son nom dans le panneau Layers.

**Visuel** : geste swipe sur l'onglet (glisser à gauche pour révéler le bouton privé, gris).

**Usage** : utiliser systématiquement le calque privé pour toute image de référence qui ne
doit **jamais** apparaître dans l'aperçu de Galerie ni dans une vidéo Time-lapse partagée
(photo de pose, croquis préparatoire d'un client, image sous droits utilisée seulement comme
guide).

**Effet des réglages** : masque uniquement l'**aperçu de Galerie et l'export Time-lapse** —
le calque reste bien visible/actif dans l'édition normale et sera inclus dans un export
classique (PNG, PSD…) si sa visibilité (œil) est activée ; penser à le masquer manuellement
avant un export si on veut aussi l'exclure de celui-ci.

**Images** : `actions/actions-add/03-actions-add.png`.

### Add Text (ajouter du texte)

**Technique** : **Actions → Add → Add text** (via le bouton clé à molette, haut gauche) crée
une boîte de texte **vectoriel éditable**, déplaçable par drag, saisie directe au clavier.
Bouton **Active Color** = couleur du texte ; bouton **Edit Style** = polices/mise en
forme/options d'édition. Pour appliquer des effets pixel : ouvrir Layers, taper la vignette du
calque texte, **Rasterize** (convertit le vectoriel en pixels, irréversible). Détail complet
renvoyé à la section **Text** du manuel.

**Usage** : ajouter un titre, une bulle de dialogue ou une légende — rester en vectoriel
(éditable) le plus longtemps possible (modifier la police/le texte à volonté), et ne
rasteriser qu'au tout dernier moment, une fois le texte définitivement validé, pour pouvoir
ensuite lui appliquer des Adjustments ou des effets de brosse.

**Effet des réglages** : tant que le calque reste vectoriel, aucun effet pixel (Adjustments,
Liquify…) ne peut s'y appliquer ; Rasterize débloque ces effets mais **supprime
définitivement** l'éditabilité du texte (plus de changement de police/contenu possible
ensuite).

### Cut / Copy / Copy canvas / Paste (Actions → Add)

**Technique** : accès alternatif aux mêmes 4 actions que le geste 3-doigts et QuickMenu.
**Cut** : retire et place dans le presse-papiers iPadOS. **Copy** : identique sans retrait.
**Copy canvas** : copie tous les calques visibles en une image aplatie. **Paste** : dépose le
contenu du presse-papiers ailleurs (canvas courant, autre canvas, autre app).

**Visuel** : capture annotée à 4 points.

**Usage** : identique aux fiches Cut/Copy/Copy All/Paste de la page **Copy Paste Menu**
ci-dessus — cet accès par menu convient quand on préfère naviguer au menu plutôt que gérer un
geste à 3 doigts.

**Effet des réglages** : voir la page Copy Paste Menu pour le détail (Cut retire l'original,
Copy le préserve, Copy canvas aplati tous les calques visibles, Paste crée toujours un
nouveau calque).

---

## Canvas — https://help.procreate.com/procreate/handbook/actions/actions-canvas

### Crop and Resize (rogner/redimensionner) — accès

**Technique** : **Actions → Canvas → Crop and Resize** ouvre une grille de recadrage
superposée à l'image ; les bords de la grille représentent les nouveaux bords du canvas.

**Visuel** : capture annotée à 7 points.
**Images** : `actions/actions-canvas/03-actions-canvas.png` (réutilisée pour plusieurs
sous-fonctions de cette page — Animation Assist, Page Assist, Drawing Guide, Flip Canvas,
Canvas Information partagent la même illustration au manifest).

### Rotation (rotation du crop)

**Technique** : curseur (slider) dans la barre d'outils du bas ; ajuste l'angle du canvas
courant relativement à la zone de recadrage.

### Freeform Crop (recadrage libre)

**Technique** : glisser un bord de la grille = étire/compresse un seul axe ; glisser un coin
= ajuste largeur et hauteur simultanément. Les valeurs numériques (barre du bas) se
mettent à jour en direct. Un message dans la barre de notification indique le nombre de
calques disponibles à la nouvelle taille. Limite matérielle : impossible de dépasser la
taille de canvas maximale supportée.

### Uniform Crop (verrou de ratio — Aspect Lock)

**Technique** : bouton **chaînon** entre les lectures largeur/hauteur ; activé, verrouille le
ratio largeur/hauteur (ex. un canvas carré reste carré quelle que soit la taille).

### Numerical Crop (recadrage numérique)

**Technique** : taper la lecture largeur ou hauteur (barre du bas) ouvre le clavier numérique
iPadOS pour saisir une valeur précise, dans l'unité définie à la création du canvas. Avec
Aspect Lock actif, l'autre axe se recalcule automatiquement.

### DPI (résolution d'impression)

**Technique** : **Actions → Canvas → Crop and Resize**, saisir la valeur DPI voulue. DPI =
nombre de pixels par pouce ; plus de pixels = plus de détail et meilleure qualité
d'impression. **Standard impression : 300 DPI minimum.** **Standard écran : 72-144 DPI.**
Changer le DPI modifie la taille physique (mm/cm/pouces) mais **pas** la taille en pixels.

### Resample (rééchantillonnage)

**Technique** : bascule **Resample** (dans Crop and Resize) : à l'activation, **Aspect Lock
s'active automatiquement** (préserve le ratio pendant le redimensionnement). Avec Resample
actif, ajuster la grille ne change plus les valeurs de dimension ; ce sont au contraire les
valeurs numériques saisies qui redimensionnent réellement l'image (agrandissement/réduction du
contenu, pas juste de la zone de canvas). Technique de resampling : **interpolation bicubique**
(peut créer des artefacts en agrandissement, car de nouveaux pixels sont générés à partir des
existants).

### Snapping in Crop & Resize (aimantation du recadrage)

**Technique** : automatique, sans réglage : les bords de la grille de recadrage s'aimantent
aux bords et aux centres horizontal/vertical du canvas, ainsi qu'aux bords de tout artwork
présent dans le canvas (permet un recadrage précis au bord d'une image).

### Animation Assist (bascule)

**Technique** : **Actions → Canvas → Animation Assist** (toggle). Une fois activé : interface
dédiée avec **Timeline** visuelle, **onion-skinning**, contrôles Play/Pause (détail complet
renvoyé à sa propre section du manuel).

**Images** : `actions/actions-canvas/03-actions-canvas.png`.

### Page Assist (bascule)

**Technique** : **Actions → Canvas → Page Assist** (toggle). Transforme les calques
individuels en pages d'un carnet de croquis avec Timeline visuelle ; peut aussi ouvrir un
**PDF multi-page importé** pour l'annoter avec tous les outils Procreate (renvoi à la section
Page Assist du manuel).

### Drawing Guide (bascule)

**Technique** : **Actions → Canvas → Drawing Guide** (toggle). Donne accès aux guides **2D
Grid, Drawing Assist, Perspective, Symmetry** (détail renvoyé à la section Drawing Guides).

### Reference Companion (fenêtre de référence flottante)

**Technique** : **Actions → Canvas → Reference** (toggle) fait apparaître une fenêtre
flottante par-dessus le canvas. Déplacement : glisser par la poignée en haut de la fenêtre.
Redimensionnement : glisser le coin bas droit ou bas gauche. Zoom/pan à l'intérieur : mêmes
gestes que sur le canvas principal. 3 boutons en bas de la fenêtre : **Canvas, Image, Face**.

### Reference Canvas (mode Canvas)

**Technique** : mode **par défaut** à l'ouverture ; affiche l'intégralité du canvas courant,
mise à jour **en direct** pendant le dessin. Zoom/pan possibles, plus utilisation de
l'**Eyedropper** directement dans cette fenêtre de référence.

### Reference Image (mode Image)

**Technique** : bouton **Image** = importe une photo (app Photos) à utiliser comme référence,
sans recourir au Split View ni à un calque dédié. Mêmes zoom/pan/Eyedropper que Reference
Canvas. Astuce : taper la fenêtre Reference Companion masque son UI (plus d'espace pour voir
l'image/canvas), retaper la réaffiche.

### Reference Face / FacePaint (mode Face)

**Technique** : bouton **Face** — disponible seulement sur iPad avec **caméra TrueDepth ou
puce A12+** — active **FacePaint** et la caméra frontale ; via AR, projette en temps réel
tout ce qui est peint sur le canvas sur le visage de l'utilisateur.

### FacePaint — Creating in FacePaint (créer un canvas FacePaint)

**Technique** : Galerie → **+** → choisir le préréglage **FacePaint** dans la liste = canvas
vierge sans calque, Reference Companion activé automatiquement en mode Face. Alternative :
**Actions → Canvas → Reference** puis bouton **Face**. 4 repères s'affichent sur le canvas
quand un visage est détecté (position yeux/nez/bouche) pour se repérer en peignant ; tout
outil Procreate standard fonctionne (calques, blend modes, effets, **Animation Assist**
compris).

**Visuel** : capture annotée à 4 points.

### FacePaint Options — Take a Photo / Record a Video / Camera / Full Screen

**Technique** : menu **Options** sur la fenêtre Reference Companion (exporte ce qui est
affiché dans cette fenêtre) : **Take a Photo** — décompte de 3 s puis capture, enregistrée
dans Photos en **3088×2320, 72 DPI, .JPG** ; **Record a Video** — enregistre la fenêtre en
**1080p, H264, .MP4** ; **Camera** — coupe la caméra frontale pour n'afficher l'œuvre FacePaint
que sur fond uni (blanc par défaut, modifiable via la couleur du calque de fond) ; **Full
Screen** — bascule un affichage plein écran de la fenêtre Reference Companion (retaper pour
revenir au canvas + fenêtre).

### Reference 3D (mode référence pour la peinture 3D)

**Technique** : Reference Companion propose 3 vues dédiées pour rester repéré en peignant sur
un canvas 3D (détail renvoyé à la section 3D Painting).

### Flip Canvas (retourner le canvas)

**Technique** : **Actions → Canvas → Flip canvas horizontally / vertically**. Retourne selon
l'axe horizontal (miroir gauche-droite) ou vertical (haut-bas). Accessible aussi depuis
**QuickMenu**. Astuce pro : le flip horizontal révèle les défauts de composition/proportions —
technique classique chez les artistes expérimentés.

**Images** : `03-actions-canvas.png`.

### Canvas Information (informations du canvas)

**Technique** : **Actions → Canvas → Canvas information** ouvre un écran divisé en 5
sections :
- **About this artwork** : signature de l'œuvre (nom, signature manuscrite, photo de profil),
  embarquée dans le fichier `.procreate` et visible par quiconque rouvre le fichier dans
  Procreate. Champs : **Artwork Title** (tap sur le titre → clavier), **Profile picture**
  (icône « personne » → From Camera / From Photos), **Made by Name** (tap sur « Name »
  grisé → clavier), **Signature** (dessin au doigt/Pencil sur le pointillé, icône (×) pour
  effacer et recommencer), **Date Created**, **Date Modified**.
- **Dimensions** : **Pixel width/height** ; **Physical width/height** (unité choisie à la
  création, calculée avec le DPI ; l'unité par défaut dépend de la région géographique) ;
  **DPI**.
- **Layers** : **Maximum layers** (plafond pour ce canvas), **Layers used**, **Layers
  available** (= maximum − utilisés), **Assisted / Clipping / masks / groups** (comptage des
  calques en Drawing Assist, des clipping masks, des layer masks, des groupes).
- **Color profile** : profil colorimétrique actif (modifiable ensuite via Color → Profiles).
- **Video settings** (si Time-lapse actif) : **Video length, Video quality, Video resolution,
  Video file size** (en Mo), **Video codec**.
- **Statistics** : **Total strokes made** (nombre de traits), **Tracked time** (temps total
  d'ouverture cumulé), **Total file size** (poids du fichier `.procreate` en Mo).

**Images** : `03-actions-canvas.png`.

---

## Share — https://help.procreate.com/procreate/handbook/actions/actions-share

### Procreate (.procreate)

**Technique** : **Actions → Share → Procreate** → choisir une destination. Garantit
l'intégrité totale (calques, masques, effets, Canvas Information, données vidéo Time-lapse
embarquées si activées). **Procreate 5.3+** a changé la compression : les fichiers exportés
depuis 5.3+ ne s'ouvrent plus dans les versions antérieures de Procreate/Procreate Pocket.

### PSD

**Technique** : **Actions → Share → PSD**. Format Adobe® Photoshop® standard : préserve
calques, noms de calques, opacité, visibilité, blend modes. Utile pour envoyer un fichier
éditable à quelqu'un sans Procreate.

### PDF

**Technique** : **Actions → Share → PDF**, choix qualité **Good / Better / Best**, puis
destination. Format adapté à la diffusion numérique et à l'impression professionnelle
(imprimeurs, éditeurs).

### JPEG

**Technique** : **Actions → Share → JPEG**. Format **« lossy »** (avec perte), aplati sur un
seul calque ; échange un peu de qualité visuelle contre un fichier bien plus léger ; très
largement supporté.

### PNG

**Technique** : **Actions → Share → PNG**. Format **« lossless »** (sans perte), aplati mais
qualité intacte ; légèrement plus lourd que JPEG mais préserve la **transparence**.

### TIFF

**Technique** : **Actions → Share → TIFF**. Aplati, qualité parfaitement préservée ; export
avec calques donnerait des fichiers volumineux, d'où l'aplatissement. Historiquement le format
de référence en impression professionnelle ; compatible avec la quasi-totalité des logiciels.

### Share Layers — PDF (par calque)

**Technique** : **Actions → Share**, section **Share Layers**. **PDF** : chaque calque
devient une page (canvas à 5 calques → PDF à 5 pages).

**Visuel** : capture annotée à 3 points.

### Share Layers — PNG (par calque)

**Technique** : chaque calque devient un fichier **PNG** séparé, regroupés dans un dossier
(canvas à 5 calques → dossier de 5 PNG).

### Share Layers — Animated GIF / PNG / MP4 / HEVC

**Technique** : chaque calque devient une **frame** d'une animation en boucle (canvas à 5
calques → boucle de 5 frames). **GIF** = format web le plus courant/polyvalent ; **PNG
animé** = idéal avec transparence ; **MP4** = moins courant que GIF mais fichiers plus légers.
Dans tous les cas, **seuls les calques visibles** sont exportés.

### Share 3D — Share Model / Share Image / Share Textures

**Technique** : 3 options pour un projet 3D — **Share Model** (formats 3D), **Share Image**
(image/vidéo), **Share Textures** (image aplatie de la texture 3D). Détail renvoyé à la
section 3D → Share.

### Destinations (destinations de partage)

**Technique** : système de partage iPadOS (AirDrop, AirPrint, toute app/service compatible) ;
déclenché automatiquement à la sélection du format. Fonctions système directes disponibles :
**Copy, Save to Photos, Assign to Contact, Print, Save to Files**, ainsi que toute app liée au
partage iOS (AirDrop, Messages, Mail, Notes…, selon les apps installées).

---

## 3D — https://help.procreate.com/procreate/handbook/actions/3d

> Cet onglet du menu Actions **n'apparaît que lorsqu'un fichier 3D OBJ ou USDZ est ouvert**.
> Accès : Galerie → ouvrir un fichier OBJ/USDZ → **Actions → 3D**.

### Show 2D Texture (afficher la texture 2D)

**Technique** : **Actions → 3D → Edit 2D texture** (toggle). Déplie l'objet 3D en une carte
de texture 2D plate (le Base Layer), pour poser les couleurs de base, retoucher, ajouter du
détail — la peinture sur cette carte fonctionne exactement comme une peinture 2D classique.
Redésactiver = retour à la vue 3D.

**Visuel** : capture annotée à 4 points (les 4 actions de cette page).

### Paint Through Mesh (peindre à travers le mesh)

**Technique** : **Actions → 3D → Paint through mesh** (toggle). Actif, les traits de brosse
**ignorent et traversent** les meshes non sélectionnés — utile pour peindre une zone
difficile d'accès ou masquée par un autre objet placé devant.

### Edit Lighting & Environment (studio d'éclairage)

**Technique** : **Actions → 3D → Edit Lighting** ouvre le **Lighting Studio** : ajout de
lumières avec réglage teinte/saturation/intensité, plus éclairage d'environnement (détail
renvoyé à la section Lighting Studio du chapitre 3D).

### View in AR (voir en réalité augmentée)

**Technique** : **Actions → 3D → View in AR**. Première utilisation : demande d'autorisation
caméra (refuser = fonctionnalité indisponible). Une fois autorisé, Procreate place l'objet sur
la première surface plane détectée par la caméra (peut nécessiter de déplacer l'iPad pour
qu'une surface soit détectée). Limite : utilise l'éclairage ambiant réel de la caméra, **pas**
les réglages du Lighting Studio. Fermeture : bouton **×** en haut à gauche de la fenêtre AR.
Export depuis ce mode : icône **Share** en haut à droite.

---

## Video — https://help.procreate.com/procreate/handbook/actions/actions-video

### Create Time-lapse Video (activation par défaut)

**Technique** : **activé par défaut** à la création d'un canvas ; enregistre en **1080p**,
qualité **Good**. Ces réglages **ne peuvent pas changer en cours de projet**, seulement avant
de commencer (voir Custom Settings → Gallery → Create).

### Custom Settings (renvoi à la création du canvas)

**Technique** : Galerie → **+** → icône Custom Canvas (2 rectangles + petit +) → **Time-lapse
settings** : résolution 1080p→4K, qualité Low→Lossless, **HEVC** (désactivé par défaut).
Validation par **Create**.

### Replay (relire le time-lapse)

**Technique** : **Actions → Video → Time-lapse Replay** : lecture en boucle **dans
Procreate**, à **30 images/seconde**, compteur du temps de lecture en haut à droite. Défilement
manuel : glisser le doigt gauche/droite sur le canvas. Zoom/pan possibles pendant la lecture
(pour observer un détail). Sortie : bouton **Done**.

**Images** : `actions/actions-video/04-actions-video.png`.

### Pause (mettre en pause l'enregistrement)

**Technique** : **Actions → Video**, bascule **Time-lapse Recording** off. Procreate demande
alors **Purge** (supprime **définitivement, sans annulation possible**, tout le
time-lapse déjà enregistré) ou **Don't Purge** (pause simple — permet ensuite d'exclure du
montage final les étapes non désirées, pour une vidéo plus courte). Reprise : rebasculer
**Time-lapse Recording** on.

**Images** : `04-actions-video.png`.

### Export (exporter le time-lapse)

**Technique** : **Actions → Video → Export Time-lapse video** → choix **Full length** ou
**30 Seconds**. **Full length** = vidéo intégrale, durée variable. **30 Seconds** = réduit à
30 s par un algorithme qui retire des frames pour accélérer, en **préservant davantage les
frames du début** du processus (là où les changements sont les plus rapides). Export vers
tout service/app lié à l'interface Files iOS.

### Insert a Private Layer into a Time-Lapse Video (renvoi)

**Technique** : un calque privé (voir Actions → Add) n'apparaît jamais dans l'export
Time-lapse, même s'il reste visible normalement dans le travail courant.

### Disable Time-lapse Video (désactivation globale)

**Technique** : **Actions → Help → Advanced Settings** (sort vers iPad Settings → Procreate)
→ bascule **Disable Time-lapse** on = arrête l'enregistrement sur **toutes** les œuvres,
existantes et futures (les enregistrements déjà faits sont conservés). Tant que la bascule
reste active, aucune capture n'a lieu ; le dessin fait pendant la désactivation **ne peut pas
être récupéré** après réactivation. La bascule locale par canvas (**Actions → Video →
Time-lapse Recording**) ne met en pause **que** l'œuvre courante, sans toucher aux réglages
des autres canvases.

**Images** : `04-actions-video.png`.

---

## Preferences — https://help.procreate.com/procreate/handbook/actions/actions-preferences

> Accès général : **Actions → Prefs**. Section « Interface Appearance » = une série de
> bascules/curseurs (capture annotée à 10 points).

### Dark / Light interface

**Technique** : bascule. Dark Mode = interface charbon discrète (focus œuvre) ; Light Mode =
contraste plus élevé pour environnements lumineux.

### Left-hand / Right-hand interface

**Technique** : bascule **Right-hand interface** ; par défaut la barre latérale est à gauche,
la bascule la déplace à droite du canvas.

### Brush scaling (mise à l'échelle des brosses)

**Technique** : bouton à 2 options — **relative to canvas** ou **relative to screen**. Par
défaut, Procreate ajuste dynamiquement la taille de la brosse au zoom (taille en pixels
constante quel que soit le niveau de zoom 2D/3D). Si les brosses semblent mal se comporter au
zoom, réglage conseillé : **relative to canvas** (comportement natif de la plupart des
brosses).

### Project canvas

**Technique** : bascule ; avec un second écran connecté (câble/AirPlay), affiche le canvas
seul plein écran sur cet écran (sans interface/zoom/interruption).

### Brush cursor

**Technique** : bascule ; affiche le contour de la forme de la brosse au contact du canvas.

### Advanced cursor (curseur avancé)

**Technique** : deux sous-réglages —
- **Brush cursor visibility** : *Show while hovering* / *Show while painting* / *Show both*.
- **Brush outline style** : **High Contrast** (contour en niveaux de gris, s'adapte
  dynamiquement à la couleur du fond survolé), **Active color** (contour dans la couleur
  active), ou **Per brush** (désactive le réglage universel, laisse chaque brosse utiliser son
  propre réglage **Cursor outline** dans Brush Studio → Apple Pencil).

### Store brushes in iCloud (stockage des brosses)

**Technique** : bascule ; **on** = bibliothèques de brosses stockées dans **Files → iCloud
Drive → Procreate Brushes** ; **off** = stockage local **Files → On My iPad → Procreate →
Brushes**. À chaque bascule, confirmation demandée : déplacer **All brushes** (toute la
collection existante) ou **New brushes only** (seuls les futurs imports/créations migrent) ;
option d'annuler le changement.

### Rapid undo delay (délai de l'undo rapide)

**Technique** : curseur ; règle le délai avant que le maintien 2-doigts (Rapid Undo) ne
commence à défiler les étapes en rafale. Plage : **aucun délai → 1,5 seconde**.

### Selection mask visibility (visibilité du masque de sélection)

**Technique** : curseur ; une fois une sélection validée (« selection mask »), les zones **non
sélectionnées** apparaissent en hachures diagonales mobiles, semi-transparentes par défaut.
Le curseur règle cette opacité (masque plus ou moins solide) ; effet visible **en temps
réel** si une sélection est active pendant le réglage.

### Size & Opacity sidebar (barre latérale taille/opacité)

**Technique** : bascule ; on = affiche la barre latérale des curseurs taille/opacité, off =
la masque. Utile pour une UI plus épurée si l'on pilote taille/opacité via les gestes Hover.

### Pressure and Smoothing → Stabilization / Motion Filtering (renvoi)

**Technique** : **Actions → Prefs → Pressure and Smoothing** regroupe **Stabilization**,
**Motion Filtering Amount**, **Motion Filtering Expression**, **Tip Attachment** — détail
complet déjà donné dans la page **Accessibility** (Stroke Stabilization) ci-dessus, ce sont
les mêmes réglages.

**Images** : `actions/actions-preferences/03-actions-preferences.png`.

### App Pressure Sensitivity (courbe de sensibilité à la pression)

**Technique** : accès **Pressure & Smoothing → App Pressure Sensitivity**. Courbe par défaut
= diagonale droite. Interaction : glisser la ligne pour la courber, ou taper pour ajouter
jusqu'à **6 poignées**. Axe horizontal = pression d'entrée (courbe déplacée à gauche = réponse
plus rapide à une pression légère ; à droite = il faut appuyer plus fort). Axe vertical =
valeur de sortie de la brosse (haut = 100 % épaisseur/opacité ; bas = trait plus fin/
transparent). Suppression d'une poignée : la retaper affiche **Delete** et **Reset**. Reset
d'une courbe : bouton **Reset**. Reset de tous les réglages globaux Pressure & Smoothing :
bouton **Reset all** (en bas du panneau).

### Gesture Controls (panneau principal)

**Technique** : **Actions → Prefs → Gesture Controls**. La plupart des raccourcis sont des
bascules on/off ; plusieurs raccourcis possibles pour une même fonction ; désactivation des
fonctions inutilisées. **Un raccourci ne peut être assigné qu'à une seule fonction** — conflit
= icône d'avertissement jaune clignotante à côté de la fonction en conflit. Certaines
fonctions (**QuickMenu, Layer Select, Drawing Assist**) sont **désactivées par défaut** — il
faut choisir un geste dans leur section pour les activer. Un **Gesture Glossary** (glossaire
des gestes) est fourni en bas du panneau.

**Images** : `03-actions-preferences.png`.

### Gesture Controls — Painting Gestures (Smudge / Erase / Assisted Drawing)

**Technique** : 3 réglages qui, une fois assignés à un geste, **forcent** ce comportement
« no matter which tool is selected » :
- **Smudge** : le geste assigné estompe toujours, quel que soit l'outil actif.
- **Erase** : idem pour l'effacement.
- **Assisted Drawing** : options *Tap Modify button* et *Apple Pencil double-tap* basculent
  **Drawing Assist** sur le calque courant ; les autres options, si un Drawing Guide existe,
  forcent l'assistance au dessin (aimantation au guide) même sur un calque non assisté.

**Visuel** : capture annotée à 3 points. Remarque : assigner le raccourci Apple Pencil à l'une
de ces 3 catégories **écrase** tout autre outil déjà assigné au Pencil.

### Gesture Controls — Advanced Feature Gestures (Eyedropper / QuickShape / QuickMenu)

**Technique** :
- **Eyedropper** : méthodes possibles — *Tap Modify Button*, *Apple Pencil double-tap*,
  *Apple Pencil Squeeze* : la pipette apparaît au dernier point marqué, glisser pour choisir
  la couleur, relâcher pour valider (le lever du doigt/Pencil valide toujours la couleur
  active, quelle que soit la méthode).
- **QuickShape** : *Draw and Hold* = méthode par défaut (dessiner puis maintenir en fin de
  trait, déclenchement après un court délai) ; les autres méthodes déclenchent QuickShape sur
  le **dernier trait** effectué avant l'activation du raccourci. Avec Apple Pencil Pro : squeeze
  une fois = déclenche QuickShape, squeeze une 2ᵉ fois = passe à la forme « parfaite » —
  activable via **Actions → Prefs → Gesture Controls → QuickShape → Apple Pencil squeeze**.
- **QuickMenu** : se ferme par tap en dehors, en continuant à peindre, ou en choisissant une
  option. Avec Apple Pencil Pro assigné au squeeze : squeezer pour ouvrir, choisir une option
  ou squeezer à nouveau pour fermer. Par tap sur le canvas : maintenir le doigt/Pencil pressé
  puis glisser = sélection instantanée (avec l'habitude, un simple « flick »).

**Visuel** : capture annotée à 3 points.

### Gesture Controls — Full-Screen Gestures (plein écran)

**Technique** : 4 premiers raccourcis de la liste = bascule (toggle) du mode Full Screen
(déclenchement une fois = active, une seconde fois = désactive). Option **Automatic** :
l'interface se masque automatiquement dès qu'on commence à peindre, puis revient après un
délai réglable (curseur : glisser à gauche = délai plus court, à droite = plus long). En mode
Full Screen, on peut toujours revenir à l'interface en tapant le bouton en haut à gauche.

### Gesture Controls — Layer Content Gestures (Clear Layer / Copy & Paste / Layer Select)

**Technique** :
- **Clear Layer** : méthode par défaut = **Scrub** (frottement 3 doigts) ; vide tout le
  contenu du calque Primary actif (annulable par Undo). Ce raccourci ne peut être utilisé que
  pour cette fonction (pas de partage possible avec une autre action). Accès alternatif :
  menu **Layer Options**.
- **Copy & Paste** : plusieurs méthodes d'invocation possibles pour le menu Copy Paste ; une
  fois ouvert, il reste affiché jusqu'à un tap sur le canvas ou le choix d'une option.
- **Layer Select** : sélection rapide d'un calque au toucher ou par squeeze (Apple Pencil
  Pro). Le calque sélectionné est surligné. S'il y a plusieurs calques superposés à
  l'emplacement touché, un menu pop-up liste tous les calques disponibles à cet endroit.
  Geste tactile : invoquer puis maintenir-glisser vers l'un des calques pour le sélectionner ;
  maintenir sur place ou taper pour ouvrir le pop-up complet (reste ouvert jusqu'à tap
  ailleurs ou choix). Geste squeeze (Pro) : survoler un calque et presser pour le sélectionner ;
  on peut changer de calque en continuant de presser tout en déplaçant le Pencil (**Layer
  Select se désactive après 5 secondes** d'inactivité — il suffit de re-presser) ; presser puis
  relâcher rapidement au-dessus d'un calque ouvre le pop-up complet.

**Visuel** : capture annotée à 3 points.

### Gesture Controls — Hover (activation des gestes de survol)

**Technique** : bascule qui active les gestes additionnels du survol Apple Pencil (pinch pour
la taille de brosse, slide pour l'opacité — détaillés dans Gestures → Hover Gestures).
Prérequis identiques : **iPadOS 16.1+**, **iPad Pro 12.9″ (6ᵉ gén.) ou 11″ (4ᵉ gén.) ou plus
récent**, **Apple Pencil 2ᵉ gén. ou Pro**.

### Gesture Controls — Gesture Options (réglages généraux)

**Technique** — 5 bascules :
- **Disable Touch actions** : les touchers au doigt ne déclenchent **plus que** les
  raccourcis gestuels (impossible de Paint/Smudge/Erase au doigt).
- **Disable Undo and Redo** : désactive le tap 2-doigts Undo et le tap 3-doigts Redo.
- **Rotate with pinch zoom** : autorise (ou non) la rotation combinée au pincement de zoom.
  **Activé par défaut**.
- **Enable 3D painting with finger** : par défaut le doigt sert à faire tourner un modèle 3D ;
  activée, cette option permet de peindre au doigt sur l'objet 3D (la rotation nécessite alors
  de maintenir le bouton Modify carré en tournant au doigt).
- **Rotate Liquify with Apple Pencil Pro** : active le twirl gauche/droite de l'outil Liquify
  via le barrel roll (Apple Pencil Pro requis).

**Visuel** : capture annotée à 5 points. Fermeture du panneau Gesture Control : bouton
**Done**.

### Gesture Glossary (glossaire des gestes)

**Technique** — définitions verbatim des gestes nommés dans tout le panneau Gesture
Controls : **Tap** (contact bref 1 doigt) · **Touch** (toucher/dessiner 1 doigt) ·
**Touch and Hold** (maintenir 1 doigt ~1 s) · **Apple Pencil** (toucher/dessiner avec la
pointe) · **Apple Pencil double-tap** (double contact rapide sur le côté plat du Pencil 2ᵉ
gén.) · **Tap Modify Button** (contact bref sur le bouton carré de la barre latérale) ·
**Hold Modify Button** (maintien du même bouton) · **Modify Button + Apple Pencil**
(maintenir le bouton en dessinant au Pencil) · **Modify Button + Touch** (toucher le canvas
d'un doigt en maintenant le bouton d'un autre) · **Draw and Hold** (dessiner puis maintenir en
fin de trait — QuickShape uniquement) · **Scrub** (frotter 3 doigts d'avant en arrière — Clear
Layer uniquement) · **Three-finger Swipe** (glisser 3 doigts vers le bas) · **Four-finger
Tap** (taper avec 4 doigts à la fois). Note : plusieurs gestes peuvent se combiner (ex. Hold
Modify Button + Touch).

---

## Help — https://help.procreate.com/procreate/handbook/actions/actions-help

### Help Center

**Technique** : lien vers le **Help Center** en ligne (Handbook + articles, contenu Procreate
Dreams/Pocket compris).

**Visuel** : capture annotée à 9 points (une par bouton/lien de la page).

### Talk to our team

**Technique** : lien vers le formulaire de support direct.

### Procreate Community

**Technique** : lien vers la communauté officielle (chat avec l'équipe et les autres
utilisateurs, partage d'idées).

### Procreate Beginners Series

**Technique** : lien vers la série de vidéos YouTube pour débutants.

### Repeat brush upgrade (relancer la migration des brosses)

**Technique** : relance la migration des brosses vers le système de fichiers iPadOS (Files
app) — utile en cas d'échec lors d'une mise à jour depuis une version antérieure à **5.4**.

### Remove brush upgrade backup (supprimer la sauvegarde de migration)

**Technique** : supprime la sauvegarde locale des anciennes brosses une fois la migration
réussie ; libère de l'espace (Settings → General → iPad Storage). ⚠️ Cette sauvegarde est
**distincte** des brosses actuelles visibles dans Procreate/Files : la supprimer rend la
migration **impossible à relancer** ensuite (action présentée comme « Danger » dans le
manuel).

### Send brush upgrade error report (envoyer un rapport d'erreur)

**Technique** : ouvre l'app mail par défaut de l'iPad, pré-remplie avec le journal d'erreurs
de migration + destinataire — pour signaler un problème rencontré après la mise à jour vers
Procreate 5.4+.

### Download 3D model pack (télécharger le pack de modèles 3D)

**Technique** : télécharge un pack de modèles 3D prêts à l'emploi dans la Galerie ; ouvrir
l'un des fichiers active automatiquement le mode **3D Painting**.

### Advanced Settings (renvoi vers les réglages iPad)

**Technique** : ouvre **Settings app → Apps → Procreate** (réglages fondamentaux qui touchent
à l'interaction tactile bas niveau avec iOS, non modifiables depuis l'app elle-même). Accès
identique : **Actions → Help → Advanced Settings**.

### Advanced Settings — Allow Access (autorisations)

**Technique** : bascules d'autorisation système : **Photos app, Bluetooth, caméra intégrée,
Siri, Document Storage**. Certaines sont nécessaires au fonctionnement (ex. impossible
d'exporter vers Photos sans l'autorisation Photos). Modifiables à tout moment depuis Advanced
Settings.

### Advanced Settings — Language (langue de l'app)

**Technique** : **19 langues d'affichage** disponibles : English, Arabic, French, German,
Hindi, Indonesian, Italian, Japanese, Korean, Malay, Polish, Portuguese, Russian, Chinese
(Simplified), Chinese (Traditional), Spanish (Spain), Spanish (Latin America), Thai, Turkish.
Le changement provoque un redémarrage de Procreate (ou une fermeture du canvas courant). Si
l'option n'apparaît pas dans les réglages : régler d'abord la langue de l'iPad
(**Settings → General → Language & Region**) sur l'une des langues listées, puis la remettre
comme voulu — l'option Language apparaît alors dans Settings → Apps → Procreate.

### Advanced Settings — Procreate Settings (réglages fondamentaux)

**Technique** — bascules/curseurs :
- **Canvas Orientation Memory** : mémorise l'orientation laissée sur chaque canvas.
- **Fit Canvas Inside Interface** : canvas superposé par l'interface, ou ajusté pour tenir
  entièrement à l'intérieur.
- **Disable Time-Lapse** : coupe l'enregistrement Time-lapse pour toutes les créations
  (détaillé dans la page Video ci-dessus).
- **Simplified Undos** : **activé par défaut**. Actif, une série d'étapes dans un même mode
  (ex. plusieurs Transformations successives) n'occupe qu'**une seule** étape d'Undo une fois
  validée, au lieu de mémoriser chaque étape individuelle — permet de remonter plus loin dans
  l'historique d'Undo.
- **Maximum Speed Distance** : distance qu'un trait doit parcourir avant que sa vitesse ne
  soit comptée à 100 % — à ajuster si les réglages de brosse basés sur la vitesse semblent
  trop brusques ou trop lents.
- **Drag and Drop Export** : deux sous-réglages — **Preferred file format** (format pour un
  glisser-déposer vers l'app Files) et **Preferred image format** (format pour un
  glisser-déposer vers l'app Photos), s'appliquant à un canvas, un Stack ou plusieurs
  canvases glissés depuis la Galerie.
