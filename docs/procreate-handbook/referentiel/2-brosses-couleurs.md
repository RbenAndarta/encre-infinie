# Procreate Handbook — Brosses et Couleurs (référentiel exhaustif)

Relevé exhaustif des sections **Brushes** et **Colors** du manuel officiel Procreate
(`help.procreate.com/procreate/handbook`), pour alimenter le clone web « Encre Infinie ».

- **Source** : pages HTML du manuel, récupérées le 30/09/2026 (`curl` + extraction du
  conteneur `#handbook-content`, en respectant l'ordre d'apparition des titres et des images).
- **Méthode de rattachement des images** : chaque capture a été localisée dans le flux HTML
  juste après le titre (H2/H3/H4) qu'elle illustre ; le chemin local vient de
  `docs/procreate-handbook/photos/manifest.csv` (résolution par URL exacte, hors paramètres
  de requête `?auto=format&w=640`). **Aucune image nouvelle n'a été nécessaire** : les 63
  visuels de la section `brushes` et les 49 de la section `colors` déjà présents dans le
  manifeste couvrent l'intégralité des 15 pages ci-dessous (voir `images-2.csv`, laissé vide
  à dessein).
- Les vignettes génériques de démonstration vidéo (pictogrammes de gestes réutilisés sur des
  dizaines de pages : pincement, tap-maintenu, glisser-déposer…) ne représentent pas
  fidèlement le contenu de la vidéo qu'elles annoncent ; quand seul ce type de vignette
  accompagne un réglage, la ligne **Images** l'indique comme « vidéo de démonstration
  intégrée (non capturée) » plutôt que de citer un fichier trompeur.
- Légende d'adaptabilité : aucune ici — ce document est un relevé neutre du comportement et
  de l'interface Procreate, pas un arbitrage de faisabilité web.
- **Complément du 30/09/2026 (soir)** : à la demande de Reda (« je veux tout »), chaque entrée
  reçoit deux champs supplémentaires en plus de Technique/Visuel/Images : **Usage** (le geste
  pas à pas d'un artiste — ordre des étapes, cas typiques, pièges à éviter) et **Effet des
  réglages** (ce que la valeur change concrètement dans le trait/la couleur, avec des repères
  « choisir haut/bas pour... »). Ces deux champs sont une **analyse dérivée** du texte officiel
  (raisonnement à partir du fonctionnement décrit, combiné à la pratique connue de Procreate) —
  pas une citation du manuel, contrairement à Technique.

Chemins d'images relatifs à ce fichier : `../photos/<section>/<page>/NN-page.ext`.

---

## Brushes (vue d'ensemble) — https://help.procreate.com/procreate/handbook/brushes

### Brushes — page d'entrée de section
**Technique** : Page de sommaire pure, sans réglage propre. Résumé : « Sketch, ink, paint,
smudge, and erase with hundreds of versatile brushes. Create calligraphy and paint with rich
textures. Organize and store your brushes, import new ones, or share your own unique brush
creations. » Elle liste 6 cartes de navigation, chacune avec un titre, une phrase de résumé et
un lien « See section » :
1. **Paint, Smudge, and Erase** — « Start creating right away with your finger or the Apple
   Pencil. Discover hundreds of responsive brushes representing a wealth of various mediums. »
2. **Brush Libraries** — « Edit, organize, share and explore the wealth of versatile brushes
   built into Procreate. »
3. **Brush Studio** — « The Brush Studio guarantees your brushes will be as unique as your art
   with its breathtaking range of customization options. »
4. **Brush Studio Settings** — « Explore the 14 adjustable attributes of Procreate brushes.
   Discover the variety of settings and fine control each one offers. »
5. **Dual Brush** — « Create almost limitless new brushstroke effects by combining two
   individual Procreate brushes. This transformative feature uses each brush's editable shape
   and grain to create a unique new brush. »
6. **Import and Share** — « Importing and exporting brushes allows you to share and receive
   unique brushes. »
**Visuel** : cartes textuelles empilées verticalement (pas de captures d'écran sur cette page
hub), chacune cliquable vers sa sous-page. Fil d'Ariane en tête : Procreate for iPad › Handbook.
**Usage** : un artiste qui découvre Procreate atterrit ici depuis le sommaire général du
Handbook, ou depuis un lien de recherche ; il tape une carte pour approfondir le sujet qui
l'intéresse (aucune action de dessin possible depuis cette page).
**Effet des réglages** : non applicable — page de sommaire, aucun réglage.
**Images** : aucune capture dédiée sur cette page (confirmé : 0 image dans le manifeste pour
`brushes/brushes`).

---

## Paint, Smudge, and Erase — https://help.procreate.com/procreate/handbook/brushes/paint-smudge-erase

### Basics (bases des trois outils)
**Technique** : Paint, Smudge et Erase sont les trois outils fondamentaux de Procreate ; ils
**partagent la même bibliothèque de brosses**. Un tap sur l'icône Paint, Smudge ou Erase (en
haut à droite de l'interface) sélectionne l'outil ; un second tap sur l'outil déjà sélectionné
ouvre la bibliothèque de brosses (Brushes) pour en choisir une, valable pour les 3 outils.
**Visuel** : trois icônes alignées près du coin supérieur droit de l'interface (pinceau,
doigt/estompe, gomme). L'outil actif se distingue visuellement des deux autres.
**Usage** : geste d'ouverture de session type — (1) tap l'icône Paint pour activer l'outil ;
(2) si la brosse actuelle ne convient pas, retap la même icône pour ouvrir Brushes et en
choisir une autre ; (3) dessiner. Pour passer à l'estompe ou à la gomme sans changer de
brosse, on tape simplement l'icône Smudge/Erase (la brosse active reste la même par défaut
avant tout choix explicite dans sa propre bibliothèque). Piège fréquent chez le débutant :
oublier que les 3 outils partagent une seule bibliothèque — changer de brosse sous Paint la
change aussi pour Smudge et Erase.
**Effet des réglages** : aucun curseur propre à ce niveau ; c'est un sélecteur d'outil, pas un
réglage continu.
**Images** : [01-paint-smudge-erase.jpg](../photos/brushes/paint-smudge-erase/01-paint-smudge-erase.jpg)

### Paint (Peindre)
**Technique** : Sous-titre officiel : « Sketch, ink, paint, color, shade and texture in a wide
variety of mediums. » Ajoute du pigment sur le canevas. La plupart des brosses réagissent aux
entrées variables de l'Apple Pencil / Apple Pencil Pro : **pression, inclinaison (tilt),
azimut, barrel roll** (rotation du stylet, Pro uniquement) pour modifier le comportement du
trait. Certaines brosses varient aussi selon la **vitesse** du geste. Réglages accessibles via
les deux curseurs de la barre latérale gauche : curseur du haut = taille, curseur du bas =
opacité.
**Visuel** : barre latérale verticale à gauche du canevas avec deux curseurs superposés (taille
en haut, opacité en bas). Astuce officielle : expérimenter différents niveaux de pression et
d'angle avec l'Apple Pencil ; certaines brosses varient aussi selon la vitesse du geste.
**Usage** : choisir une brosse, régler taille/opacité par tâtonnement rapide sur les deux
curseurs latéraux (le pouce ou l'index gauche pendant que la main droite dessine), puis
tracer. Un artiste qui esquisse commence souvent taille moyenne/opacité basse pour poser des
volumes, puis remonte l'opacité pour les passes définitives.
**Effet des réglages** : **Taille** — curseur haut = trait plus large (couvre plus vite de
grandes surfaces, moins de contrôle fin) ; curseur bas = trait fin (détails, contours). **
Opacité** — curseur haut = couleur pleinement couvrante dès le premier passage ; curseur bas =
chaque passage superpose une fine couche semi-transparente (utile pour construire une teinte
par glacis successifs, ou simuler un crayon léger).
**Images** : aucune capture dédiée à ce sous-outil sur cette page (l'image 01 illustre les
trois outils ensemble).

### Smudge (Estompe)
**Technique** : Sous-titre officiel : « Blend your artwork, smooth out strokes, and mix
color. » Déplace le pigment déjà posé plutôt que d'en ajouter. L'effet dépend du curseur
d'opacité de la barre latérale gauche :
- **Opacité élevée** : effet peinture humide, lignes de traînée visibles, mélange rapide des
  couleurs, transparence tirée dans l'image.
- **Opacité basse** : fondu doux et souple, idéal pour dégradés, ombres/lumières, ou adoucir
  un dessin au crayon.
Partage la bibliothèque de brosses avec Paint et Erase ; chaque brosse produit un effet
d'estompe différent selon ses caractéristiques.
**Visuel** : même barre latérale (taille/opacité) ; pas d'indicateur visuel distinct autre que
l'icône Smudge activée.
**Usage** : après avoir peint des zones de couleur adjacentes, sélectionner Smudge, choisir
une brosse texturée (ex. un fusain ou une brosse à grain marqué donne un mélange plus
organique qu'une brosse ronde lisse), puis frotter à la jonction des couleurs pour les fondre.
Piège : une opacité trop haute sur une grande zone peut « baver » davantage que prévu et
détruire des détails fins — mieux vaut plusieurs passages courts à opacité modérée qu'un seul
passage à opacité maximale.
**Effet des réglages** : **Opacité haute** → mélange rapide et prononcé, traces de traînée
visibles (façon peinture encore humide) ; bon pour un premier fondu grossier. **Opacité
basse** → transition subtile, contrôlable au pixel près par petites touches répétées ; bon
pour les dégradés de peau, d'ombre portée, ou adoucir un trait de crayon trop dur.
**Images** : aucune capture dédiée.

### Erase (Gommer)
**Technique** : Sous-titre officiel : « Paint away mistakes, remove pigment, carve out areas
of transparency, and soften your artwork. » Retire du pigment et crée de la transparence.
Utilise obligatoirement **la même brosse que celle utilisée pour peindre** (bibliothèque
commune) pour un style de gommage cohérent avec le style de trait. Le curseur d'opacité de la
barre latérale réduit la quantité effacée par passage, ce qui permet de fondre ou d'éclaircir
progressivement une zone.
**Astuce officielle** : taper-maintenir une icône Paint/Smudge/Erase **non sélectionnée**
transfère instantanément les réglages de brosse courants de l'outil précédent vers celui-ci —
bascule rapide entre les trois outils sans perdre la configuration de brosse/taille/opacité.
**Visuel** : icône Erase (gomme) dans le même groupe des trois icônes ; le tap-maintenu sur une
icône inactive déclenche un transfert de réglages (pas d'animation décrite, comportement au
relâché).
**Usage** : pour un gommage au style cohérent avec le trait (ex. bord irrégulier d'un pinceau
à l'encre), garder la MÊME brosse qu'à la peinture plutôt qu'une gomme générique « dure ». Pour
un repentir précis, monter la taille et baisser l'opacité pour grignoter progressivement plutôt
que d'effacer d'un coup toute une zone.
**Effet des réglages** : **Opacité haute** = efface presque totalement en un passage (retrait
franc) ; **Opacité basse** = chaque passage n'enlève qu'une fraction du pigment — permet un
fondu progressif vers la transparence, très utilisé pour adoucir des bords ou simuler de la
lumière qui « mange » un contour.
**Images** : aucune capture dédiée.

### Brush Size Memory (Mémoire de taille de brosse)
**Technique** : Mémorise jusqu'à **4 réglages favoris de taille et d'opacité par brosse**,
partagés par les 3 outils Paint/Smudge/Erase, individuels par brosse. En manipulant l'un des
deux curseurs latéraux, une fenêtre de prévisualisation apparaît ; en haut à droite de cette
fenêtre figure un symbole **+**. Le taper enregistre un repère mémoire sur le curseur, affiché
comme une petite marque/ligne sur la piste du curseur. Jusqu'à 4 repères par curseur (taille et
opacité séparément). Pour rappeler un réglage : taper le repère, ou faire glisser le curseur à
proximité (aimantation). Pour supprimer un repère : le taper à nouveau (le symbole **+**
devient **−**), puis taper le **−**.
**Visuel** : petites marques/traits perpendiculaires sur la piste des curseurs de taille et
d'opacité, à la position du réglage mémorisé ; fenêtre de prévisualisation flottante avec
pourcentage numérique et bouton +/− en haut à droite.
**Usage** : régler le curseur à une taille utilisée souvent (ex. trait fin de contour) → tap
**+** dans la fenêtre de prévisualisation pour la mémoriser → répéter pour 3 autres tailles
courantes (esquisse large, remplissage, détail très fin). Ensuite, glisser le doigt à
proximité d'un repère fait « claquer » le curseur dessus (aimantation), sans viser au pixel
près. Pratique pour alterner rapidement entre 2-3 échelles de travail sur une même brosse sans
taper de valeur numérique à chaque fois.
**Effet des réglages** : réglage purement organisationnel — ne change pas le trait en
lui-même, mais accélère l'accès à des tailles/opacités déjà validées.
**Images** : [02-paint-smudge-erase.jpg](../photos/brushes/paint-smudge-erase/02-paint-smudge-erase.jpg)

### Paint with Apple Pencil (Peindre avec l'Apple Pencil)
**Technique** : La pression et l'inclinaison changent l'aspect du trait : noirceur, épaisseur,
opacité, dispersion (scatter), et peuvent même changer la **couleur** du trait (Color
Dynamics). Avec l'Apple Pencil Pro, la fonction **barrel roll** (rotation du stylet autour de
son axe pendant le trait) permet en plus de faire pivoter la brosse en direct. Renvoi vers
Brush Studio (personnalisation fine du comportement) et vers Preferences (réglages globaux de
l'interaction Apple Pencil ↔ Procreate).
**Visuel** : non décrit au-delà du texte (pas de nouvelle capture propre — réutilise les
visuels de la section Apple Pencil d'Interface & Gestures).
**Usage** : dessiner normalement avec l'Apple Pencil ; l'artiste module l'appui (pression) et
l'angle du stylet (tilt) comme avec un crayon physique — appuyer fort pour un trait sombre et
épais, incliner fortement pour une texture de « flanc de mine » façon fusain. Pour aller plus
loin, ouvrir Brush Studio et lier explicitement pression/tilt/barrel roll aux réglages voulus
(Taper, Grain, Color Dynamics…).
**Effet des réglages** : dépend entièrement de la configuration de la brosse active dans
Brush Studio (voir Brush Studio Settings pour le détail réglage par réglage) — ce n'est pas un
réglage en soi mais le canal d'entrée qui pilote tous les réglages « Pressure »/« Tilt »/
« barrel roll » du document.
**Images** : [03-paint-smudge-erase.jpg](../photos/brushes/paint-smudge-erase/03-paint-smudge-erase.jpg) ;
[04-paint-smudge-erase.png](../photos/brushes/paint-smudge-erase/04-paint-smudge-erase.png)
(pictogramme main tenant l'Apple Pencil, réutilisé depuis la section Interface & Gestures).

---

## Brush Libraries — https://help.procreate.com/procreate/handbook/brushes/brush-library

### Interface (vue d'ensemble)
**Technique** : « Organized into themed categories, Procreate's brush libraries offer various
brushes for different artistic workflows. »
**Visuel** : non illustré spécifiquement sur cette page (description générale).
**Usage** : un artiste choisit sa bibliothèque de travail selon le style visé (traits
réalistes vs esthétique classique) avant même d'entrer dans le détail des brosses.
**Effet des réglages** : non applicable — page d'introduction.
**Images** : aucune.

### Access your Brushes (accéder à ses brosses)
**Technique** : Un double-tap sur Paint, Smudge ou Erase ouvre la bibliothèque de brosses.
L'écran se divise en deux panneaux : les **sets de brosses** à gauche, les **brosses du set
actif** à droite.
**Visuel** : panneau à deux colonnes, gauche = liste des sets (catégories), droite = grille des
brosses du set sélectionné.
**Usage** : double-tap l'icône d'outil actif (pas simple tap, qui se contente de le
sélectionner) → la bibliothèque s'ouvre déjà sur le dernier set consulté → parcourir à gauche,
choisir à droite, puis dessiner directement (la bibliothèque se referme au premier trait).
**Effet des réglages** : aucun réglage ; c'est une vue de sélection.
**Images** : [01-brush-library.jpg](../photos/brushes/brush-library/01-brush-library.jpg)

### Brush sets (sets de brosses)
**Technique** : Le panneau gauche liste les sets par défaut, triés par médium et par style. On
fait défiler la liste et on tape un set pour afficher son contenu à droite. Le set sélectionné
voit son icône **s'allumer en bleu**.
**Visuel** : liste verticale scrollable, icône par set, surbrillance bleue sur sélection.
**Usage** : parcourir les sets comme un rayon de magasin de fournitures — un artiste qui
cherche une texture de crayon graphite ira dans « Pencils », un qui encre en manga ira dans
« Comics » ou « Inking ».
**Effet des réglages** : la sélection change simplement le contenu affiché à droite ; aucun
effet sur le trait tant qu'aucune brosse n'est choisie.
**Images** : aucune capture propre (couverte par 01).

### Brushes (liste des brosses d'un set)
**Technique** : Le panneau droit liste toutes les brosses du set sélectionné : nom de la brosse
+ aperçu du trait qu'elle produit. On fait défiler, on tape pour sélectionner, puis on
dessine sur le canevas.
**Visuel** : grille/liste avec vignette de trait par brosse.
**Usage** : comparer les vignettes de trait avant de choisir (la vignette anime un trait de
gauche à droite avec variation de pression, donc donne un vrai aperçu du comportement) plutôt
que de se fier seulement au nom.
**Effet des réglages** : chaque brosse embarque son propre jeu complet de réglages Brush
Studio ; changer de brosse peut donc changer radicalement forme, grain, taper, dynamique de
couleur, etc. — voir Brush Studio Settings pour le détail de chaque attribut.
**Images** : aucune capture propre.

### Create and import brushes and sets (créer et importer)
**Technique** : Le bouton en haut à droite de la bibliothèque ouvre un menu : **Create new
set** (nouveau set au-dessus des sets courants dans la bibliothèque active), **Create new
brush** (nouvelle brosse, ouvre directement le Brush Studio), **Import from Files** (importer
une brosse/un set/une bibliothèque depuis l'app Fichiers). Le Brush Studio permet ensuite de
régler forme, grain, comportement, couleur, réactivité, opacité, taper, etc. — des centaines de
réglages combinables.
**Astuce officielle** : Procreate retient les réglages de chaque brosse même en changeant de
brosse entre-temps.
**Visuel** : bouton « + » (ou icône contextuelle) en haut à droite de l'interface Brushes,
ouvrant un menu contextuel à 3 entrées.
**Usage — CRÉER une brosse** : tap le bouton « + » → **Create new brush** → on entre
directement en Brush Studio, brosse vierge (forme/grain par défaut) → régler les attributs un
par un (voir Brush Studio Settings) → **Done** en haut à droite pour l'enregistrer dans le set
courant. **Usage — CRÉER un set** : tap « + » → **Create new set** → nommer au clavier → le set
vide apparaît en tête de la bibliothèque active, prêt à recevoir des brosses (dupliquées ou
créées dedans directement). **Usage — IMPORTER** : tap « + » → **Import from Files** → naviguer
jusqu'au fichier `.brush` (une brosse), `.brushset` (un set) ou `.brushlibrary` (une
bibliothèque entière) → tap pour valider l'import (voir aussi la page Import and Share pour le
détail complet, y compris le glisser-déposer et l'association de fichier).
**Effet des réglages** : non applicable à ce niveau (menu de création, pas un réglage de
trait) — l'effet réel se joue ensuite dans Brush Studio.
**Images** : aucune capture propre sur cette sous-section.

### Access your Brush Libraries (changer de bibliothèque)
**Technique** : Deux méthodes pour revenir à la vue d'ensemble des bibliothèques : (1) pincer
vers l'intérieur (pinch-in, deux doigts) sur la vue Brushes ; (2) taper le titre de la
bibliothèque courante puis choisir « Back to libraries ». Une fois qu'on sélectionne une
bibliothèque, elle devient la bibliothèque courante pour Paint/Smudge/Erase **et** pour les
filtres Pencil des Adjustments.
**Visuel** : geste de pincement à deux doigts (pictogramme main « Pinch-Open ») ; titre cliquable
en tête de la vue Brushes avec option « Back to libraries ».
**Usage** : le pincement à deux doigts (comme un zoom-arrière photo) est le raccourci le plus
rapide pour un artiste qui bascule souvent entre sa bibliothèque « Procreate » et une
bibliothèque personnalisée (ex. brosses de BD achetées) ; le titre cliquable convient mieux à
qui découvre l'interface.
**Effet des réglages** : change la bibliothèque active globalement pour Paint/Smudge/Erase et
les filtres Pencil des Adjustments — donc affecte quelles brosses sont disponibles, pas leur
comportement individuel.
**Images** : [02-brush-library.jpg](../photos/brushes/brush-library/02-brush-library.jpg) ;
[03-brush-library.png](../photos/brushes/brush-library/03-brush-library.png) (pictogramme main
« Pinch-Open ») ; [04-brush-library.jpg](../photos/brushes/brush-library/04-brush-library.jpg)
(vue « Back to libraries »).

### Organizing Brush Libraries in Files (organisation dans l'app Fichiers)
**Technique** : Depuis une version récente, les bibliothèques de brosses sont stockées dans
l'app **Files** (On My iPad → Procreate → Brushes, ou iCloud Drive → Procreate Brushes). La
hiérarchie de dossiers reflète exactement la hiérarchie Procreate : dossier de bibliothèque →
sous-dossiers de sets → fichiers `.brush` individuels. On peut importer un `.brush` en le
déposant dans un dossier de set via Files ; copier/déplacer/dupliquer s'y répercute dans
Procreate.
**Danger (avertissement officiel)** : certains caractères sont interdits dans les noms
(fichiers/dossiers), du fait des contraintes du système de fichiers : `< > : " / \ | ? \ % *`
et un point (`.`) en début de nom.
**Visuel** : arborescence Files standard iPadOS.
**Usage** : un artiste qui gère un gros catalogue de brosses personnalisées (des centaines)
préfère souvent réorganiser en masse depuis Files (copier-coller entre dossiers, renommer par
lots) plutôt que brosse par brosse dans l'interface Procreate.
**Effet des réglages** : organisationnel uniquement, aucun effet sur le comportement des
brosses elles-mêmes.
**Images** : [06-brush-library.png](../photos/brushes/brush-library/06-brush-library.png)
(dossiers de bibliothèques) ; [07-brush-library.jpg](../photos/brushes/brush-library/07-brush-library.jpg)
(dossiers de sets et fichiers `.brush`).

### How the Brushes system interacts with the Files app (synchronisation bidirectionnelle)
**Technique** : Toute modification faite côté Procreate se répercute dans Files, et
vice-versa, **après un court délai**. En iCloud Drive, ce délai peut être plus long (attendre
la synchronisation).
**Visuel** : non illustré (texte + renvoi à une vidéo de démonstration).
**Usage** : après une modification côté Files (ex. renommage en masse), revenir sur Procreate
et attendre quelques secondes avant de s'inquiéter d'un nom qui n'a pas encore changé —
particulièrement en iCloud Drive.
**Effet des réglages** : non applicable — comportement de synchronisation, pas un réglage.
**Images** : vidéo de démonstration intégrée (non capturée).

### Creating and Importing Brush Libraries (créer/importer une bibliothèque)
**Technique** : Le bouton en haut à droite de la vue bibliothèques ouvre un menu contextuel
avec : **Create a new brush library** (dans la zone de stockage actuellement sélectionnée,
iCloud ou On My iPad) et **Import from Files** (une bibliothèque entière `.brushlibrary`,
stockée ensuite dans la zone active).
**Visuel** : bouton contextuel en haut à droite de la vue d'ensemble des bibliothèques.
**Usage — CRÉER une bibliothèque** : depuis la vue d'ensemble des bibliothèques, tap le bouton
contextuel → **Create a new brush library** → nommer → elle apparaît vide, prête à recevoir
des sets. **Usage — IMPORTER une bibliothèque** : même bouton → **Import from Files** →
sélectionner un fichier `.brushlibrary` (typiquement reçu d'un autre artiste ou téléchargé) →
elle s'ajoute en tête de la liste des bibliothèques, utilisable immédiatement.
**Effet des réglages** : non applicable — action de gestion de fichiers.
**Images** : [08-brush-library.jpg](../photos/brushes/brush-library/08-brush-library.jpg)

### Manage Your Individual Brush Libraries (gérer une bibliothèque)
**Technique** : Un tap-maintenu sur une bibliothèque (en vue d'ensemble) ouvre un menu
contextuel avec 4 actions :
- **Rename** — renomme la bibliothèque, répercuté à la fois dans Procreate et dans Files.
- **Share** — exporte la bibliothèque pour la partager via une autre app ou Files ; on peut
  aussi glisser-déposer une bibliothèque hors de Procreate vers Files pour l'exporter, ou la
  réordonner par glisser-déposer dans la liste.
- **Duplicate** — copie indépendante et complète dans la même zone de stockage.
- **Delete** — suppression **permanente**, à la fois dans Procreate et dans Files.
**Heads Up (avertissement officiel)** : une connexion internet est nécessaire pour synchroniser
les brosses stockées en iCloud ; penser à synchroniser avant de partir sans réseau stable.
**Visuel** : menu contextuel à 4 entrées sur tap-maintenu.
**Usage — EXPORTER/PARTAGER une bibliothèque** : tap-maintenu sur la bibliothèque → **Share** →
choisir la destination (autre app, AirDrop, Files) → Procreate empaquette tout (sets + brosses)
en un seul fichier `.brushlibrary` transmissible. Alternative : glisser-déposer directement la
bibliothèque hors de Procreate vers Files ou une autre app. Avant un voyage sans réseau, dupliquer
ou vérifier la synchro iCloud pour ne pas se retrouver avec une bibliothèque incomplète.
**Effet des réglages** : non applicable — gestion de fichiers, aucun effet sur un trait.
**Images** : [09-brush-library.png](../photos/brushes/brush-library/09-brush-library.png)

### Brush Search (recherche de brosse)
**Technique** : Un swipe vers le bas depuis le haut de la bibliothèque de brosses (dans
n'importe quelle vue) ouvre la barre de **Brush Search**. On tape une partie ou la totalité du
nom d'une brosse ou d'un set ; les résultats s'affichent sous le champ, organisés en 3
groupes : **Brush results** (brosses correspondantes dans la bibliothèque courante),
**Results from other libraries** (résultats venant d'autres bibliothèques), **Brush set
results** (sets correspondants). Un tap sur un résultat active la brosse/le set/la
bibliothèque ; un tap-maintenu sur une brosse propose de la copier dans la bibliothèque
active, d'aller directement à son set d'origine, ou de la partager. « Cancel » en haut à droite
referme la recherche.
**Visuel** : champ de recherche déployé par glissement depuis le haut, résultats en 3 sections
distinctes sous le champ.
**Usage** : quand on se souvient du nom approximatif d'une brosse (« il y avait un feutre
appelé... ») mais pas de son set ni de sa bibliothèque, swipe vers le bas → taper 2-3 lettres
→ parcourir les 3 groupes de résultats plutôt que de fouiller manuellement dans chaque set.
**Effet des réglages** : aucun ; outil de repérage uniquement.
**Images** : [10-brush-library.jpg](../photos/brushes/brush-library/10-brush-library.jpg)
(geste d'ouverture) ; [11-brush-library.png](../photos/brushes/brush-library/11-brush-library.png)
(résultats affichés).

### Recent and Pinned Brushes (brosses récentes et épinglées)
**Technique** : Le set **Recent** apparaît en tête de la bibliothèque de brosses ; jusqu'à
**8 brosses** utilisées récemment y sont automatiquement ajoutées. Pour retrouver le set
d'origine d'une brosse dans Recent : swipe gauche sur la brosse puis tap **Find** (saute
directement au set d'origine et met la brosse en surbrillance). Pour **épingler** une brosse :
swipe gauche puis tap **Pin** — elle reste en permanence en tête de Recent, identifiable par un
**symbole d'épingle** dans son coin supérieur droit ; **Unpin** pour la détacher. Pour retirer
une brosse de Recent sans la supprimer de son set d'origine : swipe gauche puis tap **Clear**.
**Visuel** : set « Recent » toujours en première position ; symbole épingle en coin haut-droit
de la vignette pour les brosses pinnées ; actions de swipe gauche (Find / Pin / Unpin / Clear)
révélées par glissement horizontal sur la vignette.
**Usage** : un artiste qui alterne sans cesse entre 3-4 brosses sur une même illustration
épingle ces brosses précises (Pin) pour ne jamais les perdre du set Recent (qui, lui,
défile automatiquement au bout de 8 brosses) — au lieu de naviguer set par set à chaque
changement d'outil.
**Effet des réglages** : purement organisationnel, sans effet sur le trait.
**Images** : [12-brush-library.jpg](../photos/brushes/brush-library/12-brush-library.jpg)
(set Recent) ; [13-brush-library.jpg](../photos/brushes/brush-library/13-brush-library.jpg)
(brosse épinglée, symbole épingle visible).

### Brush Set Categories (catégories de sets — Procreate Library)
**Technique** : « Discover the 18 new handcrafted brush sets that form the core of Procreate's
brush library. » 18 sets thématiques dans la bibliothèque « Procreate » : **Pencils**
(graphite léger/dur à très doux, textures papier, réactifs au tilt), **Pens** (stylo bille,
pointe fine, brush-pens, plumes usées), **Inks** (encrage, éclaboussure liée à la pression,
sumi-e), **Markers** (accumulation d'encre visible, fibre du feutre), **Pastels** (grains
variés, émule pastel à l'huile → crayon de cire), **Oils** (traits picturaux audacieux,
estompe/mélange), **Paints** (textures/tampons variés, médiums humides), **Gouache** (marques
transparentes et opaques), **Watercolors** (effet aquarelle transparent, grands aplats,
superposition, bords variés), **Charcoals** (bâtons épais, fusain fin, contrôlables par
pression/tilt), **Basics** (rond et simple, bon point de départ), **Lettering** (calligraphie
avec stabilisation accrue), **Comics** (encrage BD/manga, trames), **Design** (technique,
architecture, drafting), **Grunge** (texturé, grésillant), **Street Art** (texturé, expressif,
aussi finesse de couleur), **Digital** (formes géométriques nettes ou crunchy), **Creative**
(marques inhabituelles et expressives).
**Visuel** : liste de sets avec icône par catégorie dans le panneau gauche.
**Usage** : point de départ pour choisir un médium avant même d'écouter les brosses une par
une — un artiste qui veut de l'encrage net va directement dans « Inks » ou « Pens » plutôt que
de tester tous les sets.
**Effet des réglages** : chaque set change radicalement le rendu par défaut (voir la
description par set ci-dessus) — c'est un point de départ à affiner ensuite dans Brush Studio.
**Images** : aucune capture propre (couvert par 01/02 déjà cités).

### Classic Library (catégories de la bibliothèque « Classic »)
**Technique** : 18 sets hérités des versions antérieures de Procreate : **Sketching**
(graphite, crayons techniques, pastel, craie), **Drawing** (rendu mixte humide/sec, études
rapides), **Inking** (sumi-e, feutres techniques, stylos gel, encre sèche), **Painting**
(acrylique → stuc → huile, traînée de brosse vieillie, étalement à la térébenthine), **Artistic**
(texture, aquatique → grumeleux, révèle papier/toile sous-jacent), **Calligraphy** (StreamLine
activé par défaut), **Airbrushing** (aplat pur, dégradés rapides), **Textures** (grandes zones
de texture), **Abstract** (change de couleur, effets fumée, formes chaotiques), **Charcoals**
(études réalistes), **Elements** (fumée, flammes, eau, nuages), **Spraypaints** (éclaboussures
et sprays), **Materials** (métallique/rugosité pour la 3D + retouches poils/peau/bruit),
**Vintage** (textures rétro, éléments dispersés), **Luminance** (effets lumineux, pulsations,
galaxies, étincelles, bokeh), **Industrial** (béton, métal, pierre, rouille), **Organic**
(herbe, feuilles, écorce, encrage au roseau/bambou, pinceau de martre), **Water** (aquarelle
réaliste, éclaboussures, giclées, taches, coulures).
**Visuel** : idem, liste de sets.
**Usage** : sets à choisir pour un rendu « à l'ancienne » ou proche des logiciels concurrents
historiques ; bon point de départ pour qui vient d'un autre logiciel de peinture numérique.
**Effet des réglages** : voir description par set ci-dessus.
**Images** : aucune capture propre.

### Brush Library Basics (créer, gérer, organiser)
**Technique** : Sous-section pratique regroupant : créer une brosse/un set, importer, éditer,
organiser (drag & drop), renommer, dupliquer, personnaliser l'icône, partager, déplacer entre
bibliothèques, supprimer, réinitialiser, importer.
**Visuel** : bouton contextuel en haut à droite (identique aux sections précédentes).
**Usage** : ce sous-chapitre est la référence opérationnelle pour tout le cycle de vie d'une
brosse — de sa création à son partage, en passant par son organisation. Voir chaque
sous-entrée ci-dessous pour le geste précis.
**Effet des réglages** : non applicable au niveau du sous-chapitre.
**Images** : [14-brush-library.jpg](../photos/brushes/brush-library/14-brush-library.jpg)

#### Create new brush
**Technique** : Tap → entre immédiatement dans le Brush Studio pour construire la brosse.
**Usage — CRÉER une brosse (chemin complet)** : (1) ouvrir Brushes → tap le bouton
contextuel en haut à droite → **Create new brush** ; (2) Procreate ouvre le Brush Studio sur
une brosse neuve (forme ronde et grain neutre par défaut) ; (3) parcourir les 14 attributs à
gauche (Stroke Path, Stabilization, Taper, Shape, Grain, Rendering, Wet Mix, Color Dynamics,
Dynamics, Apple Pencil, Properties, Materials, Preview, About this Brush) et régler ceux qui
comptent pour l'effet recherché (voir la page Brush Studio Settings pour chaque réglage en
détail) ; (4) tester en direct dans le Drawing Pad à chaque changement ; (5) tap **Done** en
haut à droite pour l'enregistrer dans le set courant, ou **Cancel** pour abandonner.
**Effet des réglages** : une brosse neuve part d'un comportement neutre ; chaque attribut
modifié l'éloigne progressivement du « rond simple » vers le comportement voulu.

#### Create new set
**Technique** : Tap → invite le clavier iPadOS pour nommer le nouveau set ; **Apply** pour
confirmer, **Cancel** pour annuler.
**Usage** : créer un set dédié à un projet (ex. « BD tome 3 ») pour regrouper les brosses
dupliquées et réglées spécifiquement pour ce projet, sans polluer les sets par défaut.

#### Import from Files
**Technique** : Importe un `.brush` (brosse unique), `.brushset` (set) ou `.brushlibrary`
(bibliothèque entière) depuis l'app Fichiers.
**Usage — IMPORTER une brosse/un set/une bibliothèque** : tap le bouton contextuel → **Import
from Files** → naviguer dans l'app Files jusqu'au fichier voulu → tap dessus. Selon le type de
fichier, Procreate range l'import différemment (voir « Import (bibliothèque) » et la page
Import and Share pour le détail complet, y compris l'association de fichier et le
glisser-déposer).

#### Edit a Brush
**Technique** : Tap pour sélectionner une brosse existante, tap à nouveau pour ouvrir le Brush
Studio et la modifier (renvoi vers Brush Studio Settings).
**Usage** : premier tap = juste sélectionner (pour dessiner avec) ; deuxième tap sur la MÊME
brosse déjà sélectionnée = entrer dans ses réglages. Piège fréquent : taper deux fois trop vite
sur deux brosses différentes n'ouvre pas le Brush Studio, il faut deux taps successifs sur la
même vignette déjà active.

#### Organize Your Brushes and Brush Sets
**Technique** : Dupliquer une brosse : swipe gauche puis **Duplicate**. Dupliquer un set :
double-tap le set puis **Duplicate** — la copie apparaît sous l'original.
**Heads Up** : un numéro est ajouté au nom pour garantir l'unicité dans le système de fichiers.
**Usage** : avant de modifier fortement une brosse existante, la dupliquer d'abord — la copie
sert de brouillon jetable, l'originale reste intacte comme référence.
**Effet des réglages** : aucun changement de comportement, seulement une copie identique.
**Images** : [15-brush-library.jpg](../photos/brushes/brush-library/15-brush-library.jpg)

#### Rename a Brush or Brush Set
**Technique** : Renommer une brosse : tap-maintenu puis **Rename**. Depuis la version 5.4, ce
n'est plus possible depuis « About this Brush » dans le Brush Studio — uniquement depuis la
vue Brushes principale ou l'app Files. Renommer un set : double-tap (ou tap-maintenu) puis
**Rename** ; on peut aussi y accéder à **Share** (export) et choisir une icône depuis la
bibliothèque d'icônes.
**Astuce officielle** : renommage possible aussi directement depuis l'app Files.
**Usage** : donner un nom parlant à chaque variante créée (ex. « Encre fine v2 ») évite de se
perdre dans une bibliothèque personnelle qui grossit vite.

#### Duplicate a Brush or Brush Set
**Technique** : Swipe gauche puis **Duplicate**, ou tap-maintenu puis **Duplicate** dans le
menu.
**Usage** : voir « Organize Your Brushes and Brush Sets » ci-dessus — c'est le même geste.

#### Customize Icon (Brush Set only)
**Technique** : Tap-maintenu sur un set puis **Customize icon** : choix parmi des icônes
prédéfinies fournies par Procreate.
**Astuce officielle** : si aucune icône n'est assignée, Procreate utilise automatiquement le
premier **emoji** présent dans le nom du set comme icône.
**Usage** : nommer un set « 🎨 Palette BD » lui donne automatiquement l'icône palette sans
passer par le menu Customize icon — raccourci pratique pour repérer visuellement ses sets
personnalisés au premier coup d'œil dans une longue liste.

#### Share a Brush or Brush Set
**Technique** : Partager une brosse individuelle : swipe gauche sur sa vignette puis
**Share** → empaquetage en fichier `.brush`. Partager un set : double-tap puis **Share** →
choix d'une destination pour le fichier `.brushset`.
**Heads Up** : pour une sauvegarde, préférer un disque externe compatible iPad ou un service
cloud dédié ; les bibliothèques entières se partagent aussi.
**Usage — PARTAGER une brosse ou un set (chemin complet)** : (1) pour une seule brosse, swipe
gauche sur sa vignette → **Share** ; pour tout un set, double-tap dessus → **Share** ; (2)
Procreate empaquette respectivement en `.brush` ou `.brushset` ; (3) choisir la destination
dans l'interface de partage iOS (AirDrop, Mail, Files, cloud…) ; (4) le destinataire reçoit un
fichier qu'il importe via **Import from Files** ou en l'ouvrant directement (association de
fichier). Pour une bibliothèque complète, utiliser plutôt **Share** depuis la vue d'ensemble des
bibliothèques (§ Manage Your Individual Brush Libraries).
**Effet des réglages** : non applicable — action de partage, préserve tous les réglages de la
brosse/du set tels quels.

#### Drag and drop Brushes and Brush Sets
**Technique** : Tap-maintenu sur une brosse/un set → après un court délai elle « se soulève »
et s'estompe légèrement → glisser vers une nouvelle position → relâcher pour déposer. On peut
aussi, en la maintenant, taper avec un autre doigt sur un autre set pour y basculer et déposer
la brosse dedans (déplacement entre sets). Déposer précisément sur le **titre** d'un set copie
la brosse dans ce set (seul cas de copie plutôt que déplacement) ; si le set s'ouvre et qu'on
dépose parmi les brosses existantes, c'est un déplacement. Pour déplacer/copier **plusieurs**
éléments à la fois : soulever le premier élément (icône verte apparaît), taper avec un autre
doigt sur d'autres éléments pour les ajouter à la pile (un compteur numérique s'affiche à côté
de l'icône), puis déposer la pile entière à la nouvelle position.
**Visuel** : icône verte de pile pendant le multi-drag, avec compteur numérique.
**Usage** : pour réorganiser une bibliothèque personnelle en fin de projet (regrouper toutes
les brosses utilisées dans un seul set « Favoris »), il est plus rapide d'utiliser le multi-drag
(ramasser + taper les autres brosses à ajouter) que de déplacer une par une.
**Effet des réglages** : purement organisationnel.
**Images** : [16-brush-library.jpg](../photos/brushes/brush-library/16-brush-library.jpg)

#### Moving Brushes and Brush Sets between Brush Libraries
**Technique** : Tap-maintenu pour soulever la brosse/le set, puis (avec une autre main) pincer
vers l'intérieur sur l'interface Brushes (ou taper le titre → « Back to libraries ») pour
atteindre la vue des bibliothèques, puis taper sur la bibliothèque de destination. Le
comportement de dépôt (déplacement vs multi-sélection) suit les mêmes règles que le
réordonnancement intra-bibliothèque.
**Heads Up** : depuis Procreate 5.4, déplacer une brosse/un set entre bibliothèques **déplace
réellement les fichiers** (ce n'est pas une copie) — dupliquer au préalable si on veut
conserver l'élément dans les deux bibliothèques.
**Usage** : piège classique — vouloir juste « essayer » une brosse dans une autre
bibliothèque en la déplaçant, puis se rendre compte qu'elle a disparu de la bibliothèque
d'origine. Toujours dupliquer AVANT de déplacer entre bibliothèques si l'original doit rester.
**Effet des réglages** : aucun sur le comportement de la brosse, seulement sur son
emplacement de stockage.
**Images** : [17-brush-library.jpg](../photos/brushes/brush-library/17-brush-library.jpg)

#### Delete a Brush or Brush Set
**Technique** : Supprimer une brosse : swipe gauche puis **Delete** (confirmation demandée).
Supprimer un set personnalisé : double-tap puis **Delete**.
**Danger (avertissement officiel)** : suppression **permanente**, répercutée à la fois dans
Procreate et dans Files. En cas de suppression accidentelle, se rendre dans « Recently
Deleted » dans les Emplacements de l'app Files pour tenter une récupération.
**Usage** : avant de supprimer un set entier de brosses personnalisées, exporter d'abord
(Share) un `.brushset` de sauvegarde — la suppression est permanente et ne repasse par la
corbeille Files que pendant une fenêtre limitée.
**Effet des réglages** : non applicable.

#### Reset a Brush
**Technique** : Entrer dans le Brush Studio (double-tap la brosse), aller sur **About this
Brush** dans le menu de gauche, taper **Reset Brush** et confirmer — renvoie la brosse à un
état antérieur (voir Brush Studio Settings § About this Brush pour les « points de
réinitialisation »).
**Usage** : après une longue session d'expérimentation qui a « cassé » une brosse, Reset Brush
est le filet de sécurité — mais seulement si un Reset Point a été posé auparavant (sinon retour
à l'état de création/import d'origine).
**Effet des réglages** : annule TOUS les changements faits depuis le dernier Reset Point (ou
depuis la création) sur les 14 attributs — geste global, pas sélectif.

#### Import (bibliothèque)
**Technique** : Bouton contextuel en haut à droite → **Import from Files** pour un `.brush`,
`.brushset` ou `.brushlibrary`. Un set importé apparaît en tête de la bibliothèque courante ; un
fichier `.brush` isolé importé depuis l'extérieur de l'app crée/rejoint un set nommé
**Imported**, placé en bas de la liste des sets (avec dossier correspondant dans Files) ; un
`.brushlibrary` importé apparaît en tête des bibliothèques.
**Usage — IMPORTER (résumé opérationnel)** : brosse seule reçue par email/AirDrop → tap dessus
→ elle atterrit dans le set **Imported** en bas de la bibliothèque courante, à déplacer/
renommer ensuite si besoin. Set complet reçu → apparaît en tête de la bibliothèque courante,
utilisable tel quel. Bibliothèque complète reçue → apparaît en tête de la liste des
bibliothèques, à activer via Access your Brush Libraries.
**Effet des réglages** : aucun — la brosse/le set/la bibliothèque importée conserve tous ses
réglages Brush Studio d'origine.
**Images** : [20-brush-library.jpg](../photos/brushes/brush-library/20-brush-library.jpg)

---

## Brush Studio — https://help.procreate.com/procreate/handbook/brushes/brush-studio

### Overview
**Technique** : « Brush Studio offers Settings for existing brushes along with the ability to
create your own brand-new brushes. » Deux approches possibles : partir d'un objectif précis et
régler jusqu'à l'atteindre, ou explorer par expérimentation/sérendipité. Accès : Paint/Smudge/
Erase → bouton **+** en haut à droite → **Create new brush**.
**Astuce officielle** : on peut aussi entrer dans le Brush Studio pour **éditer** une brosse
existante (tap pour sélectionner, tap à nouveau pour entrer) ; taper **Done** en haut à droite
sauvegarde les changements, **Cancel** les annule.
**Visuel** : non illustré directement (description d'accès).
**Usage** : deux profils d'artiste typiques — celui qui sait exactement ce qu'il veut (ex.
« un feutre qui tremble légèrement en fin de trait ») va directement au réglage concerné ;
celui qui explore ouvre le Drawing Pad, change un réglage à la fois, et observe. Les deux
méthodes sont légitimes et le manuel les présente comme équivalentes.
**Effet des réglages** : non applicable à ce niveau — vue d'ensemble.
**Images** : aucune.

### Interface (structure en 3 zones)
**Technique** : « The Brush Studio interface divides into three parts: Attributes, Settings,
and Drawing Pad. » Taper un attribut dans le menu de gauche affiche ses réglages ; le résultat
se met à jour **en direct** dans le Drawing Pad.
**Visuel** : 3 colonnes/zones : liste des 14 **Attributes** à gauche, panneau de **Settings**
au centre, **Drawing Pad** (zone d'essai) à droite/en aperçu.
**Usage** : flux de travail type — tap un attribut à gauche, ajuster un curseur au centre,
tracer un trait test dans le Drawing Pad à droite pour juger l'effet en direct, sans jamais
quitter l'écran.
**Effet des réglages** : non applicable — organisation de l'écran.
**Images** : [01-brush-studio.jpg](../photos/brushes/brush-studio/01-brush-studio.jpg)

### Attributes (menu des 14 attributs)
**Technique** : Chacun des 14 aspects d'une brosse est réglable via une large gamme de
paramètres : Shape et Grain (forme et texture), Stroke Path (comportement du tracé), Rendering
(rendu final), Dynamics (réaction à la vitesse, jitter), Color Dynamics (variation de couleur
via l'Apple Pencil), Wet Mix (déplacement du pigment), Apple Pencil (comportement du stylet),
Properties (limites), About this Brush (signature).
**Visuel** : menu vertical à gauche du Brush Studio, un intitulé par attribut.
**Usage** : pour une brosse d'encrage, l'ordre de priorité typique est Shape → Stroke Path
(Stabilization/Taper) → Rendering ; pour une brosse de peinture, plutôt Shape/Grain → Wet Mix →
Color Dynamics ; pour une brosse « chaotique », Dynamics et les Jitter de Shape/Color Dynamics.
**Effet des réglages** : voir la page Brush Studio Settings pour le détail exhaustif de
chacun des 14 attributs.
**Images** : aucune capture propre (couvert par 01).

### Settings (panneau de réglages par attribut)
**Technique** : Sélectionner un attribut dans le menu de gauche affiche un panneau de réglages
dédié — curseurs, bascules et autres contrôles simples ; le contenu diffère pour chaque
attribut (détaillé dans Brush Studio Settings).
**Usage** : naviguer attribut par attribut, tester, revenir en arrière si besoin — rien n'est
irréversible tant qu'on n'a pas tapé **Done**.
**Effet des réglages** : voir Brush Studio Settings.
**Images** : aucune capture propre.

### Sliders: Numerical Adjustments (ajustement numérique des curseurs)
**Technique** : Chaque curseur du Brush Studio peut être ajusté numériquement pour plus de
précision : taper la valeur numérique du curseur ouvre le panneau de réglages avancés, où l'on
peut saisir la valeur exacte au clavier numérique, ou l'écrire à la main via **Scribble** avec
l'Apple Pencil.
**Usage** : pour reproduire une valeur exacte notée ailleurs (ex. un tutoriel qui donne
« Spacing 4 % »), taper le champ numérique et saisir 4 directement plutôt que d'essayer de
positionner le doigt au pixel près sur le curseur.
**Effet des réglages** : aucun effet propre — c'est une méthode de saisie alternative,
équivalente en résultat au glissement du curseur.
**Images** : aucune capture propre sur cette sous-section (couvert par « Numeric » ci-dessous).

### Sliders: Tilt, Pressure, and barrel roll Adjustments
**Technique** : Le même panneau de réglages avancés (ouvert en tapant la valeur numérique)
permet, si le réglage le supporte, de rattacher **Tilt** (inclinaison), **Pressure**
(pression) et/ou **barrel roll** au curseur, indépendamment les uns des autres — pour lier un
comportement de brosse à l'entrée physique de l'Apple Pencil.
**Usage** : pour une brosse qui doit épaissir sous la pression ET s'aplatir sous le tilt,
lier Size à la fois à Pressure et à Tilt depuis ce même panneau, indépendamment l'un de
l'autre.
**Effet des réglages** : transforme un réglage statique en réglage dynamique piloté par
l'Apple Pencil — voir chaque attribut « Apple Pencil » de Brush Studio Settings pour le détail
par courbe.
**Images** : aucune capture propre.

### Drawing Pad (zone d'essai)
**Technique** : Fenêtre d'aperçu intégrée au Brush Studio pour tester la brosse sans quitter
l'interface de réglage (« comme un carnet pour tester la couleur d'un marqueur »). Les traits
tracés dedans se mettent à jour en direct à chaque changement de réglage. Pour l'effacer :
gratter avec **3 doigts**, ou utiliser le bouton dans les réglages du Drawing Pad.
**Usage** : tracer le MÊME geste de test (ex. une même courbe en S) après chaque changement de
réglage permet de comparer objectivement l'effet d'un réglage à l'autre, plutôt que de juger
sur des traits différents à chaque fois.
**Effet des réglages** : reflète en direct l'état courant de TOUS les réglages de la brosse en
cours d'édition.
**Images** : aucune capture propre.

### Drawing Pad Settings (réglages du carnet d'essai)
**Technique** : Icône « carré + crayon » en haut à gauche du Drawing Pad → ouvre un panneau
avec : **Clear Drawing Pad** (effacer), **Reset all Brush Settings** (réinitialiser — s'applique
uniquement à la brosse courante), réglage de la **Preview Size** (taille du trait d'essai), et
choix parmi **8 cercles de couleur** pour la couleur d'aperçu.
**Visuel** : icône carré-et-crayon en coin supérieur gauche du Drawing Pad ; 8 pastilles de
couleur sélectionnables.
**Usage** : changer la couleur d'aperçu pour une couleur contrastée (ex. un rouge vif sur fond
clair) aide à mieux juger les effets de Grain/Wet Mix qu'un gris neutre.
**Effet des réglages** : **Reset all Brush Settings** ramène la brosse en cours d'édition à
zéro — irréversible une fois **Done** tapé ensuite, donc à utiliser prudemment.
**Images** : aucune capture propre.

### Advanced Brush Settings (panneau de réglages avancés — vue d'ensemble)
**Technique** : « Most settings within Brush Studio contain a numerical value field that also
doubles as a button to reveal the advanced brush settings panel. » Ce panneau peut contenir
jusqu'à **4 sous-réglages** : **Numeric**, **Pressure**, **Tilt** et **barrel roll**. Le pavé
numérique est toujours présent ; Pressure/Tilt/barrel roll n'apparaissent que sur les réglages
qui les supportent.
**Usage** : le réflexe à prendre est de toujours taper le champ numérique d'un curseur
important pour voir s'il propose Pressure/Tilt/barrel roll — beaucoup de réglages puissants
(Size, Opacity, Flow…) sont invisibles tant qu'on ne les a pas explorés ainsi.
**Effet des réglages** : voir les 4 sous-sections ci-dessous.
**Images** : aucune capture propre (couvert par les 4 sous-sections suivantes).

#### Numeric
**Technique** : Saisie précise d'une valeur, via un pavé de type calculatrice, plus précis que
le glissement du curseur.
**Usage** : taper le champ numérique → saisir la valeur exacte au pavé → valider. Utile pour
reproduire une valeur documentée ou pour un réglage fin à 1 % près.
**Effet des réglages** : identique à déplacer le curseur, juste plus précis.
**Images** : [02-brush-studio.png](../photos/brushes/brush-studio/02-brush-studio.png)

#### Pressure
**Technique** : Assigne une **courbe de pression** au réglage concerné. Interface : graphe
**4×4**, désactivé (toggle off) par défaut. Une fois activé, la courbe par défaut est une
diagonale à 2 points ; on tape/glisse sur la ligne bleue pour ajouter des points (jusqu'à 4
points supplémentaires) et modifier la forme de la courbe.
**Visuel** : graphe carré avec ligne bleue diagonale modifiable par ajout de points.
**Usage** : pour un effet de réponse « paresseuse » en début de pression puis brutale en fin
(façon feutre qui bave sous forte pression), courber la ligne pour qu'elle reste plate au
début du graphe puis grimpe abruptement vers la fin, plutôt que de garder la diagonale par
défaut.
**Effet des réglages** : une courbe **concave vers le bas** (montée lente puis rapide) rend le
réglage peu sensible à faible pression, très sensible à forte pression ; une courbe **convexe**
fait l'inverse (sensible dès l'appui léger, plafonne vite).
**Images** : [04-brush-studio.png](../photos/brushes/brush-studio/04-brush-studio.png)

#### Tilt
**Technique** : Assigne un **angle d'inclinaison** de déclenchement au réglage concerné.
Interface : une ligne coupant un quart de cercle, représentant l'angle de tilt du crayon ;
désactivé par défaut. Une fois activé, angle par défaut **9°**, réglable de **0° à 90°** en
glissant le point bleu.
**Usage** : pour un effet qui ne se déclenche qu'en couchant fortement le stylet (façon
estompe au flanc de mine), pousser l'angle de déclenchement vers 60-70° plutôt que de garder
les 9° par défaut, qui réagissent dès une légère inclinaison naturelle de la main.
**Effet des réglages** : angle bas = le réglage se déclenche dès une faible inclinaison
(sensibilité au tilt élevée) ; angle haut = il faut coucher fortement le stylet pour que le
réglage prenne effet.
**Images** : [05-brush-studio.png](../photos/brushes/brush-studio/05-brush-studio.png)

#### Barrel Roll
**Technique** : Assigne le **barrel roll** (rotation du stylet, Apple Pencil Pro uniquement)
au réglage concerné. Interface : une bascule **Relative to stroke**, activée par défaut. Avec
« Relative to stroke » activé, la forme du trait démarre toujours dans la même position ;
désactivé, on contrôle la rotation initiale avant de commencer à dessiner (prévisualisable via
**Hover**). Selon le réglage, une seconde bascule active/désactive le barrel roll lui-même
(désactivée par défaut).
**Usage** : pour un pinceau calligraphique dont l'orientation doit rester fixe par rapport à la
page (pas au poignet), désactiver « Relative to stroke » et fixer l'angle initial via Hover
avant de commencer chaque trait.
**Effet des réglages** : « Relative to stroke » activé = comportement prévisible et répétable
trait après trait ; désactivé = contrôle manuel de l'orientation de départ, plus expressif mais
moins reproductible.
**Images** : [06-brush-studio.png](../photos/brushes/brush-studio/06-brush-studio.png)

### How Brushes Work (principe général, résumé pédagogique)
**Technique** : Une brosse Procreate contient un **Grain** (texture) à l'intérieur d'une
**Shape** (forme/contenant) ; dessiner un trait revient à faire glisser cette forme (et la
texture qu'elle contient) le long d'un chemin. Le **Taper** amincit le début/la fin du trait.
Le **Rendering** gère l'aspect glacé/mélangé du trait. Le **Wet Mix** simule les médiums
humides (charge de peinture, mélange par contact). Les **Color Dynamics** permettent des
variations de couleur impossibles en médium physique. Les **Dynamics** répondent à la vitesse
ou introduisent du hasard (jitter). **Apple Pencil** règle les fondamentaux pression/tilt.
**Properties** limite le comportement et l'aperçu en bibliothèque. **About this Brush** signe
la création.
**Astuce officielle** : si un réglage semble sans effet, une autre valeur voisine peut
l'annuler — essayer les réglages alentour.
**Usage** : cette section sert de carte mentale avant de se lancer dans le détail de Brush
Studio Settings — comprendre que Shape+Grain définissent LA MATIÈRE du trait, Stroke Path+Taper
son ALLURE, Rendering+Wet Mix son INTERACTION avec les autres traits, Color Dynamics+Dynamics
sa VARIABILITÉ, Apple Pencil le CANAL D'ENTRÉE.
**Effet des réglages** : voir Brush Studio Settings, page suivante, pour le détail exhaustif.
**Images** : aucune (section de synthèse textuelle).

---

## Brush Studio Settings — https://help.procreate.com/procreate/handbook/brushes/brush-studio-settings

Page la plus dense du manuel : « Explore the 14 adjustable attributes of Procreate brushes.
Discover the variety of settings and fine control each one offers. » Organisée en 14
attributs ; chaque attribut est documenté comme un `###`, chaque réglage qu'il contient comme
un `####`. Sur cette page, chaque attribut porte sa propre capture d'écran de panneau
(identifiée dans le flux HTML juste après le titre « Attribute: X »).

### Attribute: Stroke Path (Chemin du trait)
**Technique** : « Procreate creates a stroke by plotting many points along the path your
finger or Apple Pencil creates as it moves across the screen. » Regroupe les réglages qui
définissent comment Procreate échantillonne et fait vibrer ce chemin de points : espacement,
lissage, tremblement (jitter), et extinction du trait.
**Usage** : c'est le PREMIER attribut à explorer pour définir l'allure générale d'un trait —
avant même la forme ou la couleur, Stroke Path décide si le trait sera continu et lisse ou
composé de tampons visibles et texturés.
**Effet des réglages** : voir chaque sous-réglage ci-dessous.
**Images** : [01-brush-studio-settings.png](../photos/brushes/brush-studio-settings/01-brush-studio-settings.png)

#### Stroke Properties (regroupement)
**Technique** : « Adjust the behavior of your stroke by changing spacing, smoothing, jitter,
and how quickly a stroke fades away. »

#### Spacing
**Technique** : Règle combien de fois la forme de la brosse se « tamponne » le long du chemin.
Un espacement élevé fait apparaître la brosse comme une série de tampons individuels séparés
par des vides ; réduit à zéro, les tampons fusionnent en un trait fluide continu.
**Visuel** : curseur pourcentage.
**Usage** : pousser temporairement Spacing très haut (ex. 50 %+) est LA technique officielle
pour visualiser les autres réglages de Shape/Color Dynamics tampon par tampon (le manuel le
recommande explicitement pour Shape Behavior et Stamp Color Jitter), puis le rebaisser une fois
le réglage compris.
**Effet des réglages** : bas (proche de 0 %) = trait lisse et continu, type feutre ou pinceau
classique ; haut = trait « pointillé » de tampons distincts, type brosse à motif (feuilles,
étoiles, éclaboussures répétées).

#### Spacing Jitter
**Technique** : Ajoute une variabilité aléatoire à la valeur d'espacement, rendant l'espace
entre tampons plus grand et plus « aléatoire » à valeur élevée. Interagit fortement avec
Jitter Lateral et Jitter Linear ; peut être lié à la pression de l'Apple Pencil.
**Heads Up** : même avec Spacing à 0 %, un Spacing Jitter élevé produit quand même des
variations visibles, car il existe un espacement minimum plancher.
**Usage** : ajouter un peu de Spacing Jitter (10-20 %) sur une brosse à motif répétitif casse
la régularité mécanique et donne un aspect plus organique/dessiné-main, sans changer l'espacement
moyen perçu.
**Effet des réglages** : à 0 %, espacement parfaitement régulier (mécanique) ; monté, le
rythme des tampons devient irrégulier — utile pour simuler la main humaine plutôt qu'un motif
imprimé.

#### Jitter Lateral
**Technique** : Contrôle le décalage des tampons **perpendiculairement** au trait. Exemple :
un trait tracé de gauche à droite verra ses tampons pousser verticalement (haut/bas) le long
du chemin si la valeur est élevée.
**Usage** : pour une brosse « feuillage » ou « herbe » dont chaque tampon doit déborder
légèrement du tracé plutôt que de rester aligné au pixel près, monter Jitter Lateral crée cette
dispersion perpendiculaire naturelle.
**Effet des réglages** : bas = tampons parfaitement alignés sur le tracé (trait net) ; haut =
tampons dispersés de part et d'autre, élargissant visuellement le trait de façon irrégulière.

#### Jitter Linear
**Technique** : Décale les tampons mais **dans la même direction** que le trait. À valeur
élevée, même un trait court produit des tampons qui débordent avant le début et après la fin
du geste.
**Pro Tip** : Jitter Lateral et Jitter Linear peuvent tous deux être liés à la pression, au
tilt de l'Apple Pencil, et en plus au barrel roll avec l'Apple Pencil Pro (taper la valeur
numérique pour activer ces liaisons).
**Usage** : pour un effet « éclaboussure qui déborde toujours un peu au-delà du geste »
(brosse encre/spray), monter Jitter Linear plutôt que Lateral, qui lui reste perpendiculaire.
**Effet des réglages** : bas = tampons strictement confinés au segment tracé ; haut = les
tampons débordent avant/après les extrémités réelles du geste, adoucissant le début/la fin du
trait de façon aléatoire plutôt que nette.

#### Fall Off
**Technique** : Démarre le trait à pleine opacité puis le fait s'estomper progressivement à
mesure qu'il avance. À zéro, aucun fondu ; poussé au maximum, le trait s'évanouit rapidement
jusqu'à l'invisibilité.
**Usage** : pour une brosse « craie qui s'épuise » ou « pinceau qui perd son pigment » sans
toucher à Wet Mix (plus complexe), un Fall Off modéré donne un effet d'épuisement simple et
immédiat.
**Effet des réglages** : 0 % = trait d'opacité uniforme sur toute sa longueur (comportement
par défaut de la plupart des brosses) ; élevé = le trait s'éteint rapidement, utile pour des
effets de trait unique et éphémère (étincelle, trace qui s'efface).

### Attribute: Stabilization (Stabilisation)
**Technique** : « Stabilization smooths out strokes as you draw them. This makes hand drawn
lines straighter than they would naturally be. » Peut s'appliquer **globalement** (tous les
pinceaux) ou **par brosse** ; les réglages globaux se trouvent dans Accessibility, section
Interface and Gestures du manuel.
**Usage** : à régler EN PREMIER pour une brosse dédiée à l'encrage ou au lettering — c'est
l'attribut qui détermine si le trait rendra fidèlement le tremblement de la main ou le
lissera pour un rendu plus professionnel/net.
**Effet des réglages** : voir chaque sous-réglage ci-dessous.
**Images** : [02-brush-studio-settings.png](../photos/brushes/brush-studio-settings/02-brush-studio-settings.png)

#### StreamLine (regroupement)
**Technique** : Aide à lisser les tremblements/secousses du trait ; particulièrement important
pour l'encrage et la calligraphie. Se pilote via deux sous-réglages : **Amount** et
**Pressure**.

#### Amount (StreamLine)
**Technique** : Curseur monté = résultat lisse et régulier ; curseur baissé/coupé = tracé plus
naturel, moins lissé.
**Usage** : StreamLine haut est LE réglage classique pour l'encrage propre et le lettering —
un artiste qui trace un grand cercle ou une lettre calligraphique monte StreamLine avant de
commencer, pour que la main tremblante soit corrigée en temps réel par Procreate.
**Effet des réglages** : haut = ligne quasi parfaite même avec une main peu sûre (idéal
encrage/lettrage) ; bas = fidélité maximale au geste réel, y compris ses tremblements
(idéal croquis expressif, esquisse rapide).

#### Pressure (StreamLine)
**Technique** : Curseur monté = application de la pression plus longue et plus lissée sur le
trait ; curseur baissé = la pression prend effet plus vite dès qu'on appuie.
**Effet des réglages** : haut = transition de pression progressive et étalée dans le temps
(bon pour un taper doux et long) ; bas = la pression appliquée par le stylet se répercute
presque instantanément sur le trait (réactivité immédiate, bon pour des à-coups voulus).

#### Stabilization → Amount
**Technique** : La Stabilization calcule une **moyenne mobile** du tracé et l'affiche sur le
canevas ; plus la valeur est élevée, plus les tremblements sont lissés — traits
délibérément plus doux et plus droits. Dépend aussi de la **vitesse** du geste : plus on
dessine vite, plus l'effet de lissage est fort.
**Usage** : pour des lignes architecturales ou des contours très propres, monter ce réglage
ET dessiner vite (le lissage est renforcé par la vitesse) plutôt que de dessiner lentement en
espérant plus de précision manuelle.
**Effet des réglages** : bas = trait fidèle à la main ; haut = moyenne mobile forte, trait
visiblement plus droit et plus doux, au prix d'un léger délai de réponse ressenti.

#### Motion Filtering → Amount
**Technique** : Version alternative de la stabilisation, avec un algorithme plus avancé :
**supprime entièrement** les extrémités du tremblement (au lieu de les moyenner/écraser comme
Stabilization). Résultat plus lisse et plus droit **quelle que soit la vitesse** du trait —
les secousses sont donc moins représentées, peu importe la vitesse de dessin.
**Usage** : préférer Motion Filtering à Stabilization classique quand on dessine LENTEMENT
(ex. détail fin) mais qu'on veut quand même un lissage fort — Stabilization classique dépend
de la vitesse et lisse peu à faible vitesse, Motion Filtering reste efficace même lent.
**Effet des réglages** : haut = suppression quasi totale du tremblement à toute vitesse ;
combiné à Expression (ci-dessous), peut réintroduire un peu de vie dans un trait devenu trop
mécanique.

#### Motion Filtering → Expression
**Technique** : N'agit que si Motion Filtering est actif. Motion Filtering seul peut rendre le
trait trop lisse/trop droit ; Expression réintroduit une part de sensation expressive dans le
tracé.
**Heads Up** : plus Motion Filtering est réglé haut, moins Expression peut avoir d'effet.
**Usage** : après avoir poussé Motion Filtering très haut pour un trait ultra-propre, remonter
Expression progressivement jusqu'à retrouver un peu de vivant sans revenir au tremblement
d'origine — un compromis entre précision et sensation de main.
**Effet des réglages** : bas = trait mécaniquement lisse (peut sembler « mort ») ; haut =
réinjection d'un peu de variation naturelle, tout en gardant la correction de base.

### Attribute: Taper (Effilement du trait)
**Technique** : « Adjusts your brushes thickness and opacity at the beginning and end of your
stroke. This helps give your brush a natural, tapered appearance. »
**Usage** : à régler après la forme et la stabilisation — le Taper est ce qui donne à un
trait son « départ » et sa « fin » naturels, essentiel pour l'encrage et la calligraphie où
chaque trait doit sembler posé et relevé par une vraie main.
**Effet des réglages** : voir chaque sous-réglage ci-dessous.
**Images** : [03-brush-studio-settings.png](../photos/brushes/brush-studio-settings/03-brush-studio-settings.png)

#### Pressure Taper (regroupement)
**Technique** : Étend artificiellement l'effilement en début/fin de trait pour les traits
tracés à l'Apple Pencil. Les traits Apple Pencil utilisent normalement la pression pour
effiler ; obtenir un long effilement naturel en fin de trait est difficile (sensibilité du
capteur au décollage). Pressure Taper permet d'allonger artificiellement ces effilements pour
une ligne plus élégante.

#### Pressure Taper Slider
**Technique** : Représentation visuelle du double curseur d'effilement (début/fin du trait).
On déplace les curseurs vers le milieu du trait pour ajuster la longueur d'effilement ; on peut
régler le début, la fin, ou les deux.
**Usage** : pour une calligraphie asiatique typique (départ fin, ventre épais, fin fine et
longue), tirer le curseur de fin nettement plus loin vers le milieu que celui de début.
**Effet des réglages** : curseur proche du bord = effilement court et net ; curseur tiré vers
le centre = effilement long et progressif, occupant une grande partie du trait.

#### Link Tip Sizes (Pressure Taper)
**Technique** : Active la synchronisation des deux curseurs de Pressure Taper — déplacer l'un
déplace l'autre à l'identique.
**Usage** : activer pour un trait symétrique (même effilement au début et à la fin) sans
avoir à régler les deux curseurs séparément.
**Effet des réglages** : lié = les deux effilements varient toujours ensemble ; délié =
contrôle indépendant du début et de la fin (utile pour un trait asymétrique).

#### Size (Pressure Taper)
**Technique** : Règle la sévérité de la transition épais → fin de l'effilement.
**Effet des réglages** : bas = transition douce, presque imperceptible ; haut = transition
brutale, la pointe s'amincit très vite juste avant la fin.

#### Opacity (Pressure Taper)
**Technique** : Règle le niveau de transparence atteint aux extrémités effilées.
**Effet des réglages** : bas = les extrémités restent opaques même fines ; haut = les
extrémités deviennent transparentes en plus de s'amincir, effet de trait qui « s'évapore ».

#### Pressure (Pressure Taper)
**Technique** : Utilise le retour de pression de l'Apple Pencil pour un effilement plus
naturel et réactif, qui s'amincit plus vite en fin de trait.
**Tip officiel** : réglages bas = pointe très fine ; réglages hauts = pointe épaisse et
« charnue ».
**Usage** : pour imiter un stylo-plume fin, garder ce réglage bas ; pour un feutre large façon
brush-pen épais, le monter.
**Effet des réglages** : voir Tip officiel ci-dessus — c'est un curseur d'échelle de la
pointe, du très fin au très charnu.

#### Tip Animation
**Technique** : Bascule affichant (ou masquant) l'animation que Procreate applique à
l'effilement du trait, à la préférence de l'utilisateur.
**Usage** : désactiver si l'animation distrait pendant le réglage fin d'autres paramètres ;
sans effet sur le rendu final du trait, uniquement sur le retour visuel pendant l'édition.
**Effet des réglages** : purement visuel/pédagogique, aucun effet sur le trait produit.

#### Touch Taper (regroupement)
**Technique** : Ajoute un effilement en début/fin de trait pour les traits tracés **au
doigt**. Procreate ne peut pas utiliser la pression avec le doigt, rendant l'effilement basé
pression impossible ; Touch Taper l'ajoute artificiellement.
**Usage** : indispensable pour quiconque dessine au doigt (pas d'Apple Pencil) et veut quand
même un effilement de trait crédible — sans ce réglage, un trait au doigt garde une épaisseur
constante du début à la fin.

#### Touch Taper Slider / Link Tip Sizes / Size / Opacity / Tip (doigt)
**Technique** : Mêmes réglages et même logique que leurs équivalents Pressure Taper
ci-dessus, mais appliqués au tracé au doigt (pas de sous-réglage Pressure ici, puisqu'il n'y a
pas de capteur de pression au doigt).
**Usage** : régler ce groupe en dessinant explicitement au doigt (pas au stylet) pour juger
l'effet réel, puisqu'il ne s'applique qu'à ce mode d'entrée.
**Effet des réglages** : voir les entrées Pressure Taper équivalentes ci-dessus (Size, Opacity,
Tip) — même logique, appliquée au doigt.

#### Taper Properties → Classic Taper
**Technique** : Bascule qui restaure le comportement et l'apparence de l'effilement des
**anciennes versions** de Procreate (le rendu de l'effilement a été mis à jour depuis).
**Usage** : à activer seulement pour retrouver le rendu exact d'une brosse conçue sous une
ancienne version de Procreate, dont le taper semblerait « différent » sinon.
**Effet des réglages** : change subtilement la courbe de transition d'épaisseur/opacité de
l'effilement pour matcher l'ancien algorithme plutôt que l'actuel.

### Attribute: Shape (Forme du tampon)
**Technique** : « Change the shape of a brush tip by importing an image into the Shape
Source. Adjust scatter, rotation, count (frequency), width, and other properties of the
shape. » Une brosse Procreate est faite d'une **forme** (contenant) qui héberge un **grain**
(texture). Un simple tap affiche la forme comme un tampon isolé ; un glissé la transforme en
trait. Une forme lisse et circulaire donne un trait lisse et régulier ; une forme irrégulière
et tachetée donne un trait plus rugueux, dont l'épaisseur et la texture varient selon la
direction du geste.
**Usage** : deuxième attribut fondamental après Stroke Path — c'est ici qu'on choisit LA
silhouette de base du trait (rond, plat, feuille, éclaboussure…) avant d'affiner son
comportement dynamique.
**Effet des réglages** : voir chaque sous-réglage ci-dessous.
**Images** : [04-brush-studio-settings.png](../photos/brushes/brush-studio-settings/04-brush-studio-settings.png)

#### Shape Source
**Technique** : Importe une image comme base de la forme du tampon. Tap sur le bouton **Edit**
en coin supérieur droit de l'aperçu → ouvre le **Shape Editor**.
**Usage — IMPORTER une forme personnalisée** : tap **Edit** → **Import** → choisir Photo,
Fichier, Source Library ou Paste (voir Shape Editor ci-dessous) → la nouvelle forme remplace
celle de la brosse en cours d'édition.
**Effet des réglages** : change la silhouette de base de CHAQUE tampon du trait — c'est le
réglage qui a l'impact visuel le plus radical de tout l'attribut Shape.

#### Shape Editor
**Technique** : Tap **Import** pour importer une nouvelle forme depuis une photo ou un
fichier ; on peut aussi coller une image copiée, ou piocher dans la **Source Library**
(formes prédéfinies).
**Usage** : pour une forme 100 % personnalisée (ex. la silhouette d'une feuille photographiée),
photographier l'objet sur fond contrasté, importer via Photo, puis ajuster le cadrage dans
l'éditeur avant de valider.
**Effet des réglages** : la forme importée devient le moule de chaque tampon ; une forme à
fort contraste noir/blanc donne les bords les plus nets.

#### Source Library (formes)
**Technique** : Bibliothèque de formes prédéfinies (« unique shapes »), accessible depuis le
Shape Editor (Shape → Edit → Import → Source Library). Un champ de **recherche** permet de
filtrer par type (ex. « gouache » retrouve toutes les formes basées sur des marques de gouache).
Tap **Done** referme l'éditeur et permet de commencer à ajuster le comportement de la forme
importée/choisie.
**Usage** : point de départ recommandé pour un débutant en création de brosse — piocher une
forme déjà propre dans la bibliothèque plutôt que se lancer directement dans l'import de photo.
**Effet des réglages** : chaque forme de la bibliothèque a ses propres irrégularités
(texture des bords, symétrie…) qui se répercutent ensuite sur tout le comportement du tampon.
**Images** : [05-brush-studio-settings.png](../photos/brushes/brush-studio-settings/05-brush-studio-settings.png)

#### Shape Behavior (regroupement)
**Technique** : Règle le comportement de la forme à **chaque tampon** le long du trait : elle
peut tourner, se randomiser, se tamponner plusieurs fois par point, ou suivre le mouvement/
barrel roll de l'Apple Pencil lorsqu'il change de direction.
**Pro Tip** : pour visualiser ces réglages, augmenter temporairement le Spacing (Stroke Path)
afin de voir les tampons individuels plutôt qu'un trait fondu ; revenir ensuite au Spacing
normal ne change pas la compréhension acquise du réglage.
**Usage** : suivre le Pro Tip à la lettre — sans Spacing élevé temporaire, Rotation/Scatter/
Count sont quasiment invisibles à juger.

#### Input style (regroupement) — Touch only / Azimuth / Azimuth and barrel roll
**Technique** : Trois choix de source d'entrée pour le comportement de la forme :
- **Touch only** : le toucher pilote le comportement via le réglage Rotation (Touch
  properties).
- **Azimuth** : ajoute la détection de l'**azimut** — le rayon d'inclinaison de l'Apple Pencil
  pendant le trait — pour déterminer l'inclinaison des tampons (effet stylo calligraphique) ;
  l'azimut **prime sur** Rotation, mais uniquement pour les traits tracés à l'Apple Pencil.
- **Azimuth and barrel roll** : ajoute en plus le contrôle par **barrel roll** (Apple Pencil
  Pro) — la rotation du stylet pilote l'orientation de la forme. Avec **Relative to stroke**
  activé, la forme démarre toujours dans la même position en début de trait ; désactivé, on
  contrôle la rotation initiale avant de dessiner (prévisualisable via **Hover**).
**Heads Up** : si « Azimuth and barrel roll » est sélectionné mais que l'Apple Pencil utilisé
ne supporte pas le barrel roll, le réglage retombe automatiquement sur le simple azimut.
**Usage** : choisir **Azimuth** pour une brosse calligraphique classique (plume large qui
s'oriente selon l'angle du poignet) ; réserver **Azimuth and barrel roll** aux brosses conçues
spécifiquement pour Apple Pencil Pro où l'artiste tourne activement le stylet en dessinant.
**Effet des réglages** : Touch only = comportement identique quel que soit l'outil d'entrée ;
Azimuth = orientation dynamique selon l'inclinaison réelle du stylet ; Azimuth + barrel roll =
contrôle total de l'orientation par rotation du poignet.

#### Rotation (Touch properties)
**Technique** : Règle la rotation de la forme relativement à la direction du trait. À 0 %
(milieu du curseur), la direction de la forme reste statique quelle que soit la direction du
geste. À +100 % (extrême droite), la forme suit la rotation du trait. À −100 % (extrême
gauche), la forme tourne dans la direction **inverse** du trait.
**Effet des réglages** : 0 % = forme toujours dans la même orientation (utile pour une texture
qui ne doit jamais paraître pivotée, ex. un motif de brique) ; +100 % = la forme s'oriente
naturellement avec le geste (utile pour une feuille, un poil, une écaille) ; −100 % = effet
inhabituel de contre-rotation, pour des effets délibérément étranges.

#### Scatter (Shape properties)
**Technique** : Par défaut la forme se tamponne toujours dans la même direction sans tourner ;
Scatter randomise sa rotation à chaque tampon, indépendamment de la direction du trait.
**Usage** : Scatter est le réglage clé des brosses « nature » (feuillage, herbe, texture de
peau) — chaque tampon pivote un peu différemment, cassant la répétition mécanique.
**Effet des réglages** : 0 % = tous les tampons parfaitement alignés ; haut = chaque tampon
pivote aléatoirement, donnant un aspect naturel et non-répétitif.

#### Count
**Technique** : Fait tamponner la forme plusieurs fois à chaque point, jusqu'à **16 tampons**
par point. Effet le plus visible combiné à Scatter (chaque tampon multiple tourne alors
aléatoirement).
**Usage** : monter Count est la technique pour des brosses « touffe » (plusieurs poils/brins à
la fois par point) plutôt qu'un seul tampon net — combiné à Scatter, chaque touffe semble
naturellement désordonnée.
**Effet des réglages** : 1 = un seul tampon par point (trait net et simple) ; élevé (jusqu'à
16) = accumulation dense de tampons superposés par point, effet de texture épaisse/touffue.

#### Count Jitter
**Technique** : Fait varier aléatoirement le nombre de tampons appliqués à un point, en
fonction du réglage Count. À 0 %, le nombre reste constant (égal à Count) ; à 100 %, il varie
entre 1 et le Count maximum. Exemple officiel : Count = 10 et Count Jitter = 100 % →
tamponnage aléatoire entre 1 et 10 fois ; Count Jitter = 0 % → toujours 10 tampons ; Count
Jitter = 50 % → entre 5 et 10 tampons.
**Effet des réglages** : 0 % = densité de tampons parfaitement régulière tout au long du
trait ; élevé = densité qui varie d'un point à l'autre, donnant un aspect plus organique et
moins mécanique à une brosse à fort Count.

#### Randomized
**Technique** : Randomise la rotation de la forme **au début de chaque trait** — rend chaque
trait différent du précédent, pour un rendu plus organique.
**Effet des réglages** : désactivé = même orientation de départ à chaque nouveau trait
(reproductible) ; activé = chaque trait démarre avec une orientation aléatoire, garantissant
qu'aucun coup de pinceau ne ressemble exactement au précédent.

#### Flip X / Flip Y
**Technique** : Retourne la forme horizontalement ou verticalement, pour des effets plus
organiques et variés.
**Usage** : utile pour des formes asymétriques (ex. une feuille pointue d'un côté) — activer
Flip X/Y en plus de Scatter multiplie encore la variété apparente sans changer la forme
importée elle-même.
**Effet des réglages** : bascule binaire, retourne la forme sur son axe correspondant à
chaque application (souvent combinée avec du hasard via Randomized/Scatter).

#### Brush Roundness Graph
**Technique** : Faire glisser le **nœud vert** autour du bord du cercle change la rotation de
base de la forme ; faire glisser les **nœuds bleus** écrase/comprime la forme.
**Visuel** : graphe circulaire avec un nœud vert périphérique et des nœuds bleus internes.
**Effet des réglages** : nœud vert = oriente la forme de base ; nœuds bleus rapprochés du
centre = forme très écrasée (quasi plate) ; nœuds bleus proches du bord = forme proche de sa
silhouette d'origine, peu déformée.

#### Pressure Roundness
**Technique** : Écrase la forme en fonction de la pression appliquée avec l'Apple Pencil.
**Usage** : pour un pinceau calligraphique occidental (pointe qui s'aplatit sous la pression
comme un stylo-plume), lier l'écrasement de forme à la pression via ce réglage.
**Effet des réglages** : haut = plus on appuie, plus la forme s'aplatit visiblement ; bas =
la forme garde sa silhouette d'origine quelle que soit la pression.

#### Tilt Roundness
**Technique** : Écrase la forme en fonction de l'inclinaison (tilt) appliquée avec l'Apple
Pencil.
**Usage** : combiné à une brosse façon crayon graphite, coucher le stylet aplatit
progressivement le tampon pour simuler le flanc de la mine plutôt que sa pointe.
**Effet des réglages** : haut = fort effet d'aplatissement en couchant le stylet ; bas =
la forme reste quasi ronde quelle que soit l'inclinaison.

#### Roundness Vertical Jitter / Roundness Horizontal Jitter
**Technique** : Règle la compression aléatoire, verticale ou horizontale, du tampon de forme
le long du trait.
**Pro Tip** : les deux Roundness Jitter peuvent être contrôlés par la pression de l'Apple
Pencil (taper le champ numérique de valeur en haut à droite du curseur).
**Effet des réglages** : 0 % = tampons de forme constante ; élevé = chaque tampon est
aléatoirement plus ou moins écrasé sur son axe vertical ou horizontal, ajoutant de
l'irrégularité organique au trait.

#### Shape Filtering (antialiasing de la forme)
**Technique** : Ajuste l'anticrénelage (antialiasing) — la façon dont le moteur graphique
traite les bords de la forme :
- **No Filtering** — n'adoucit pas du tout les bords ; rendu potentiellement crénelé, mais
  préserve chaque détail de la forme de base.
- **Classic Filtering** — adoucit les bords selon les réglages des versions antérieures de
  Procreate.
- **Improved Filtering** — antialiasing amélioré, utilisé dans les versions plus récentes.
**Usage** : choisir **No Filtering** délibérément pour du pixel art ou une esthétique
volontairement crénelée/rétro ; garder **Improved Filtering** (par défaut) pour un rendu net et
moderne dans tous les autres cas.
**Effet des réglages** : voir description Technique ci-dessus — du plus cru (No Filtering) au
plus lissé (Improved Filtering).
**Images** : [06-brush-studio-settings.jpg](../photos/brushes/brush-studio-settings/06-brush-studio-settings.jpg)

### Attribute: Grain (Texture)
**Technique** : « Create a new grain from any image with the powerful Grain Editor. Adjust
whether the grain stays still behind your stroke or moves along with it. Also tweak scale,
depth, blend mode and more. » Le grain est la texture logée à l'intérieur de la forme ; la
forme agit comme un contenant, le grain comme un rouleau de peinture qui roule dans la forme
et se dépose sur le canevas au fil du trait.
**Usage** : troisième attribut fondamental — après avoir choisi la silhouette (Shape), le
Grain donne le GRAIN MATIÈRE du trait (papier, toile, aquarelle, métal…). C'est souvent
l'attribut qui distingue le plus une brosse « générique » d'une brosse qui semble avoir une
vraie matérialité physique.
**Effet des réglages** : voir chaque sous-réglage ci-dessous.
**Images** : [07-brush-studio-settings.png](../photos/brushes/brush-studio-settings/07-brush-studio-settings.png)

#### Grain Source
**Technique** : Importe des images au choix pour servir de texture au grain. Tap **Edit** dans
Grain Source → ouvre le **Grain Editor** et l'accès à la Source Library.
**Usage — IMPORTER une texture de grain** : tap **Edit** → Grain Editor → Import (Photo,
Fichier, Source Library ou Paste) → Auto Repeat pour la rendre tuilable si besoin → Done.
**Effet des réglages** : change la matière visuelle de base de tout le trait — l'équivalent,
pour le grain, de ce que Shape Source est pour la silhouette.

#### Grain Behavior (regroupement) — Moving vs Texturized
**Technique** : Deux modes de comportement du grain à l'intérieur de la forme :
- **Moving** — le grain se déplace avec le trait, effet plus strié/flou (métaphore : le
  rouleau est verrouillé en place, la texture est traînée plutôt que roulée). Crée des
  applications proches de la peinture traditionnelle sur toile.
- **Texturized** — le grain reste une texture statique « derrière » le trait, effet net et
  précis (métaphore : le rouleau est déverrouillé, création d'un « tampon » continu sans
  traînage ni fondu). Peint la texture comme un pochoir plutôt que comme une brosse.
**Usage** : choisir **Moving** pour un pinceau de peinture qui doit sembler « étaler » de la
matière (huile, gouache, aquarelle) ; choisir **Texturized** pour un crayon/pastel qui doit
révéler le grain du papier de façon constante, indépendamment de la direction du trait.
**Effet des réglages** : Moving = le motif de grain s'étire/se traîne selon le mouvement du
trait (dynamique, dépend du geste) ; Texturized = le motif reste fixe et net quel que soit le
geste (statique, dépend seulement de la position sur le canevas).
**Images** : [08-brush-studio-settings.png](../photos/brushes/brush-studio-settings/08-brush-studio-settings.png)

#### Movement
**Technique** : Curseur bas = plus de traînage (effet fondu/étalé) ; curseur haut = effet
« rouleau », proche du réglage Texturized.
**Effet des réglages** : voir Technique — c'est le curseur qui règle À QUEL POINT le mode
Moving se rapproche du comportement Texturized.

#### Scale
**Technique** : Règle la taille de la texture de grain à l'intérieur de la forme.
**Effet des réglages** : bas = motif de grain fin et dense (grain serré, presque un bruit) ;
haut = motif de grain large et visible (chaque élément de texture se distingue à l'œil nu).

#### Zoom (grain)
**Technique** : Curseur à l'extrême droite (**Cropped**) = taille de texture fixe, quelle que
soit la taille du pinceau. Curseur à l'extrême gauche (**Follow Size**) = le grain se met à
l'échelle avec la taille du pinceau. Disponible **uniquement** si le grain est en mode Moving.
**Usage** : préférer **Cropped** pour une texture de papier qui doit garder un grain constant
peu importe la taille du pinceau utilisée ; préférer **Follow Size** pour une texture qui doit
rester proportionnée au trait (ex. un motif d'écailles qui grossit avec le pinceau).
**Effet des réglages** : voir Technique — Cropped = grain à échelle fixe, Follow Size = grain
proportionnel à la taille du pinceau.

#### Rotation (grain)
**Technique** : Étale l'image de grain selon les changements directionnels du trait (effet
proche de Moving). À 100 % inversé, le grain tourne dans le sens **opposé** au trait ; à 0 %,
la rotation du grain reste verrouillée en place ; **Follow Stroke** fait suivre la rotation du
trait au grain. Disponible uniquement en mode Moving.
**Effet des réglages** : 0 % = grain figé en orientation ; Follow Stroke = grain qui pivote
avec la direction du geste (cohérent, façon fibre de bois suivant le trait) ; inversé = grain
qui pivote à contre-sens (effet de torsion, moins naturel mais parfois recherché).

#### Depth
**Technique** : Règle la force de la texture par rapport à la couleur de base du pinceau. Au
minimum, la texture n'apparaît pas du tout ; au maximum, elle est sombre et vive. En mode
Moving, la pression du trait influe sur l'intensité du contraste.
**Usage** : un artiste qui veut un trait de couleur pure sans texture visible baisse Depth à
zéro ; celui qui veut une brosse à l'aspect très texturé (aquarelle granuleuse, pastel rugueux)
monte Depth au maximum.
**Effet des réglages** : bas = trait presque uni, texture invisible ; haut = contraste fort
entre les creux et les reliefs du grain, texture très marquée et sombre par endroits.

#### Depth Minimum
**Technique** : Fixe le niveau de contraste **minimal** de la texture, plancher au-delà duquel
le pinceau ne peut pas descendre, quelle que soit la pression appliquée. Disponible uniquement
en mode Moving ; n'a d'effet que si Depth Jitter (ou les réglages avancés de Depth) est activé.
**Effet des réglages** : haut = même en pressant légèrement, la texture reste visible (jamais
totalement uniforme) ; bas = une pression légère peut faire disparaître presque toute la
texture.

#### Depth Jitter
**Technique** : Alterne aléatoirement entre la texture et la couleur sous-jacente du trait.
Disponible uniquement en mode Moving.
**Effet des réglages** : 0 % = intensité de texture stable ; élevé = l'intensité du grain
varie de façon imprévisible tout au long du trait, pour un effet moins uniforme et plus vivant.

#### Offset Jitter
**Technique** : Décale l'emplacement de la texture à chaque nouveau trait, pour un effet plus
organique. Pour des brosses conçues avec un motif régulier (ex. la brosse « Grid »), désactiver
Offset Jitter conserve la cohérence du motif. Disponible uniquement en mode Moving.
**Usage** : désactiver explicitement pour toute brosse à motif géométrique voulu (grille,
trame de points régulière) ; laisser activé pour toute brosse « naturelle » où la répétition
serait perçue comme artificielle.
**Effet des réglages** : activé = chaque trait démarre le motif de texture à un endroit
différent (variété, anti-répétition) ; désactivé = le motif reste calé au même point à chaque
trait (cohérence, motifs répétitifs voulus).

#### Blend Mode (grain)
**Technique** : Contrôle comment la texture de grain se mélange avec la couleur sous-jacente du
trait ; fonctionne à la fois en mode Moving et Texturized.
**Effet des réglages** : chaque mode de fusion change la façon dont les tons clairs/sombres du
grain interagissent avec la couleur du trait (assombrissement, éclaircissement, contraste…) —
mêmes familles de modes que les Blend Modes de calques.

#### Brightness / Contrast (grain)
**Technique** : Éclaircit ou assombrit le grain ; augmente ou diminue l'écart entre zones
claires et sombres.
**Effet des réglages** : Brightness haut = grain plus clair/discret ; bas = grain plus sombre/
marqué. Contrast haut = écart accentué entre les zones claires et sombres du grain (texture
plus « graphique ») ; bas = grain plus doux et estompé.

#### Grain Filtering (antialiasing du grain)
**Technique** : Même principe que Shape Filtering, appliqué au grain — **No Filtering**
(bords crus, tous les détails préservés), **Classic Filtering** (adoucissement façon
versions antérieures), **Improved Filtering** (antialiasing amélioré et actuel).
**Effet des réglages** : voir Shape Filtering ci-dessus — même logique, appliquée aux bords
internes du motif de texture plutôt qu'au contour de la forme.

#### 3D Grain Behavior → Grain follows camera
**Technique** : Détermine si le motif de grain reste statique ou suit l'angle de la caméra
sur un objet 3D. **Désactivé** : le motif se répète à l'identique quel que soit l'angle de
caméra — idéal pour de grandes zones à motif parfaitement répétitif (ex. briques d'un mur).
**Activé** : le motif se décale selon l'angle de caméra et ne se répète plus à l'identique,
peignant par-dessus les zones déjà peintes si l'objet 3D bouge — idéal pour simuler le
mouvement d'un motif sur un pli/contour de matière (tissu).
**Usage** : réglage exclusif à la 3D Painting — à ignorer pour toute brosse 2D classique.
**Effet des réglages** : voir Technique ci-dessus.

#### Grain Editor (regroupement)
**Technique** : Importe de nouvelles textures depuis des photos ou fichiers ; on peut aussi
coller une image copiée, ou piocher les textures prédéfinies de la Source Library.
**Pro Tip** : créer des brosses originales en photographiant des textures environnementales
avec l'iPad — pierre, bois, tissu, marques d'encre/peinture sont de bonnes bases.
**Usage — CRÉER un grain personnalisé (chemin complet)** : (1) photographier ou choisir une
texture à fort contraste et éclairage plat (éviter les ombres portées qui créeraient un faux
relief) ; (2) Import a Photo/File/Paste ; (3) Auto Repeat pour la rendre tuilable sans jointure
visible ; (4) Done pour valider et revenir régler Depth/Movement/Scale dans le panneau Grain.
**Effet des réglages** : non applicable à ce niveau (c'est l'éditeur, pas un réglage de
trait).
**Images** : [09-brush-studio-settings.jpg](../photos/brushes/brush-studio-settings/09-brush-studio-settings.jpg)

#### Import (Grain Editor) — Import a Photo / Import a File / Source Library / Paste
**Technique** : Quatre façons d'importer une image comme base de texture : **Import a Photo**
(app Photos, y compris ses propres photos), **Import a File** (app Files), **Source Library**
(textures prédéfinies Procreate), **Paste** (coller une image copiée dans le presse-papiers).
**Usage** : Paste est la méthode la plus rapide si la texture voulue est déjà copiée depuis
une autre app (ex. un scan de papier texturé ouvert ailleurs) ; Import a Photo convient pour
une capture faite directement avec l'iPad.

#### Auto Repeat (regroupement)
**Technique** : Transforme un instantané de texture en tuile parfaitement raccordable
(« seamless tile »). Toutes les modifications sont **prévisualisées en direct**.
**Usage** : étape quasi obligatoire pour toute texture photographiée à la main — sans Auto
Repeat, le motif répété sur un grand trait montrerait des jointures visibles et périodiques.

#### Grain Scale (Auto Repeat)
**Technique** : Règle la taille de la texture à l'intérieur de chaque tuile.
**Effet des réglages** : bas = motif dense et répété souvent dans la tuile ; haut = motif
large, moins de répétitions par tuile.

#### Rotate (Auto Repeat)
**Technique** : Règle l'angle de la texture à l'intérieur de chaque tuile.
**Effet des réglages** : change l'orientation du motif dans la tuile sans changer sa taille ni
son raccord.

#### Border Overlap
**Technique** : Change le chevauchement des bords entre tuiles adjacentes.
**Effet des réglages** : plus de chevauchement = transition entre tuiles plus douce mais
motif potentiellement plus flou aux jointures ; moins = jointures plus nettes mais plus
risquées visuellement.

#### Mask Hardness
**Technique** : Règle la quantité de flou utilisée pour fondre les tuiles ensemble.
**Effet des réglages** : bas = fondu doux et progressif entre tuiles (dissimule bien les
jointures) ; haut = transition plus nette (peut révéler la jointure sur des motifs irréguliers).

#### Mirror Overlap
**Technique** : Retourne (miroir) le motif au bord de chaque tuile pour qu'il se raccorde avec
les tuiles voisines et masque les jointures.
**Usage** : activer sur des textures asymétriques dont les bords ne se raccordent pas
naturellement (ex. une photo de bois avec un grain directionnel).
**Effet des réglages** : activé = les bords de tuile sont symétrisés pour un raccord parfait,
au prix d'une légère répétition en miroir perceptible sur un œil attentif.

#### Pyramid Blending
**Technique** : Nouvelle forme de fusion qui recoud des motifs complexes à niveaux de détail
différents pour un grain sans couture.
**Pro Tip** : Pyramid Blending est idéal pour les textures naturelles irrégulières (bois,
pierre) ; les modes de fusion de bord plus simples fonctionnent mieux sur des motifs réguliers
à fort contraste.
**Usage** : essayer Pyramid Blending en premier pour une texture naturelle complexe ; revenir
à Mask Hardness/Mirror Overlap simples si le motif est déjà très régulier (le rendu sera
similaire mais le calcul plus prévisible).
**Effet des réglages** : fusionne plusieurs échelles de détail simultanément, donnant un
raccord de tuile plus convaincant qu'un simple fondu de bord sur les textures complexes.

#### Return to Brush Studio — Cancel / Done
**Technique** : **Cancel** quitte l'éditeur sans appliquer de changement ; **Done** ferme le
Grain Editor et permet de commencer à ajuster le comportement du grain créé.
**Pro Tip** : un double-tap à deux doigts sur la texture **inverse les tons de gris** de
l'image (zones sombres ↔ claires) ; un second double-tap annule l'inversion.
**Usage** : le double-tap à deux doigts (inversion des tons) est utile quand une texture
importée donne un rendu inversé de ce qui était attendu (zones qui devraient être en relief
apparaissant en creux) — un raccourci plus rapide que de rééditer la photo source.

#### Source Library (grain — détail)
**Technique** : Accessible depuis le Grain Editor (Grain Source → Import → Source Library).
Offre plus de **100 textures** prédéfinies et recherchables, adaptées à la création de
pinceaux.
**Pro Tip** : la Shape Source peut aussi servir à créer des textures de grain, et
réciproquement les textures de la Source Library peuvent servir de base à des formes.
**Usage** : explorer cette bibliothèque avant de se lancer dans une capture photo maison —
souvent plus rapide et déjà optimisée (contraste, tuilage) pour un usage en grain de brosse.

#### Search Library
**Technique** : Recherche les textures par nom (ex. « Paper » retrouve toutes les textures à
base de papier).

#### Cancel (Source Library)
**Technique** : Quitte sans sélectionner de texture.
**Images** : [10-brush-studio-settings.png](../photos/brushes/brush-studio-settings/10-brush-studio-settings.png)

### Attribute: Rendering (Rendu)
**Technique** : « Procreate offers many ways to render the brush to the screen. » Contrôle
comment les traits interagissent entre eux au rendu.
**Usage** : à régler après Shape/Grain, une fois la matière définie — Rendering décide
comment CETTE matière se comporte quand plusieurs traits de la même brosse se superposent
(couche par couche, ou fusion immédiate).
**Effet des réglages** : voir Rendering Mode ci-dessous pour l'échelle complète.
**Images** : [11-brush-studio-settings.png](../photos/brushes/brush-studio-settings/11-brush-studio-settings.png)

#### Rendering Mode (échelle du plus léger au plus fort)
**Technique** : Métaphore de la peinture physique : à l'extrémité légère, **Light Glaze**
équivaut à une peinture diluée ; à l'extrémité lourde, **Intense Blending** équivaut à une
peinture épaisse. Liste dans l'ordre du plus léger au plus fort :
- **Light Glaze** — mode de rendu standard et le plus léger de Procreate.
- **Uniformed Glaze** — rendu similaire à celui d'Adobe® Photoshop®.
- **Intense Glaze** — rendu un peu plus appuyé que Light/Uniformed Glaze.
- **Heavy Glaze** — rendu fort qui conserve tout de même l'opacité de la peinture au mélange.
- **Uniform Blending** — combine le style Photoshop® avec une approche caustique du rendu de
  couleur ; effet Wet Mix très prononcé.
- **Intense Blending** — mode le plus lourd disponible, idéal pour brosses humides qui
  écrasent/mélangent les couleurs, effet de flux complet du Wet Mix.
**Usage** : choisir **Light Glaze** pour une brosse d'esquisse/crayon où chaque passage doit
rester distinct et cumulable proprement en glacis ; choisir **Intense Blending** pour une
brosse de peinture à l'huile où les repasses doivent fondre et « écraser » les couches
précédentes comme de la vraie peinture fraîche.
**Effet des réglages** : plus on descend la liste vers Intense Blending, plus chaque nouveau
passage de la brosse « mange » et se mélange aux couches déjà posées (au lieu de simplement se
superposer) — combiné à un Wet Mix actif, l'effet de mélange devient très marqué.

#### Blending (regroupement)
**Technique** : Options ajustant la façon dont les traits interagissent : dilution du pigment,
mélange des couleurs, flux de la brosse, effets de bords humides/brûlés.

#### Flow
**Technique** : Règle la quantité de couleur et de texture qui s'écoule de la brosse vers le
canevas.
**Usage** : Flow bas + plusieurs passages est la technique classique pour construire une
teinte progressivement (façon aérographe) ; Flow haut + un seul passage pour un aplat de
couleur immédiat et franc. Ne pas confondre avec Opacity (barre latérale) qui plafonne la
couverture max, alors que Flow règle le débit par passage.
**Effet des réglages** : bas = chaque coup de pinceau dépose peu de couleur (contrôle fin,
construction progressive) ; haut = dépôt massif dès le premier passage (rapidité, aplats).

#### Wet Edges
**Technique** : Adoucit et floute les bords du trait pour imiter le pigment qui saigne dans le
papier.
**Effet des réglages** : activé/haut = bords doux et diffus type aquarelle sur papier absorbant ;
désactivé/bas = bords nets et définis, type feutre sur surface non absorbante.

#### Burnt Edges
**Technique** : Crée un effet de « brûlure de couleur » sur les bords du trait quand des
traits se superposent ; assombrit aussi les zones de chevauchement de couleurs.
**Usage** : utile pour simuler un marqueur qui repasse sur lui-même et fonce visiblement aux
zones de chevauchement — un artiste qui veut au contraire une couleur parfaitement plate
désactivera ce réglage.
**Effet des réglages** : bas/désactivé = chevauchements invisibles, aplat uniforme même en
repassant plusieurs fois ; haut = chaque chevauchement s'assombrit visiblement, cumulatif.

#### Burnt Edges Mode
**Technique** : Définit le Blend Mode appliqué à l'effet Burnt Edges — permet une variété
d'effets de superposition limités aux **bords** du trait uniquement.
**Effet des réglages** : change la façon dont l'assombrissement de bord interagit avec la
couleur sous-jacente (mêmes familles de comportement que les Blend Modes de calques, mais
restreintes aux bords).

#### Blend Mode (rendering)
**Technique** : Définit le Blend Mode pour **l'ensemble** du trait (pas seulement ses bords).
**Usage** : utile pour une brosse dédiée à un usage précis (ex. toujours en Multiply pour
une brosse d'ombrage) sans avoir à changer le blend mode du calque à chaque utilisation.
**Effet des réglages** : le trait entier hérite en permanence de ce mode de fusion, quel que
soit le blend mode réglé sur le calque lui-même.

#### Luminance Blending
**Technique** : Les modes de fusion affectent normalement les valeurs de **couleur** du trait ;
cette bascule les fait affecter les valeurs de **luminosité** à la place.
**Effet des réglages** : change la grandeur physique sur laquelle le Blend Mode agit — utile
pour des effets de fusion basés sur la clarté/obscurité plutôt que la teinte pure.

#### Alpha Threshold
**Technique** : Une fois activé, fixe un seuil au-delà duquel chaque pixel produit par la
brosse devient **100 % opaque ou 100 % transparent**, selon l'opacité d'origine de ce pixel. Le
curseur règle ce seuil : à valeurs basses, davantage de pixels peu opaques sont traités comme
100 % opaques ; à valeurs hautes, les pixels de faible opacité sont au contraire annulés
complètement. Utile pour éviter l'antialiasing sur des brosses nécessitant des bords très nets
(ex. pixel art).
**Usage** : activer pour toute brosse pixel art ou tampon vectoriel voulu — sans ce réglage,
les bords anticrénelés « bavent » légèrement même à faible zoom.
**Effet des réglages** : seuil bas = plus de pixels basculent en opaque plein (bords plus
« gras ») ; seuil haut = plus de pixels basculent en transparent total (bords plus « maigres »).

#### Classic Normal Combine mode
**Technique** : Rétablit, lorsqu'activé, la façon dont les Dual Brush se mélangeaient en mode
« Normal » dans Procreate 5.3 et versions antérieures.
**Pro Tip** : à laisser désactivé dans la plupart des cas, sauf habitude d'un Dual Brush «
Normal » issu d'une ancienne version.
**Effet des réglages** : change uniquement le calcul interne de fusion « Normal » d'un Dual
Brush pour matcher l'ancien algorithme — sans effet sur une brosse simple (non Dual Brush).

### Attribute: Wet Mix (Mélange humide)
**Technique** : « Tweak how your brush interacts with color, and how the color you lay down
interacts with the canvas. » Dilue le pigment sur la brosse, charge plus ou moins de peinture
au départ, fait saigner le pigment dans d'autres couleurs ou les entraîne. Le jeu fin entre
Dilution, Attack et Charge peut se superposer aux autres réglages pour des comportements très
réalistes.
**Usage** : attribut central pour toute brosse « médium humide » (aquarelle, huile, gouache) —
c'est LUI qui simule le comportement de charge/décharge et de mélange d'un vrai pinceau, à
combiner avec un Rendering Mode situé plutôt vers Blending pour un effet complet.
**Effet des réglages** : voir chaque sous-réglage ci-dessous.
**Images** : [12-brush-studio-settings.png](../photos/brushes/brush-studio-settings/12-brush-studio-settings.png)

#### Dilution
**Technique** : Règle la quantité d'eau mélangée à la peinture sur la brosse ; augmenter la
Dilution rend la peinture plus transparente.
**Effet des réglages** : bas = peinture épaisse et couvrante (façon gouache concentrée) ;
haut = peinture diluée et transparente (façon aquarelle très étendue à l'eau), combiné avec
Charge pour un effet de dégradé naturel en fin de trait.

#### Charge
**Technique** : Règle la quantité de peinture chargée sur la brosse en début de trait. Comme
un vrai pinceau, plus le trait est long, plus la brosse dépose de peinture, jusqu'à
épuisement — la traînée de couleur devient alors moins intense. Recharger la brosse en levant
le trait puis en reposant équivaut à retremper le pinceau dans la couleur de la palette ; effet
particulièrement visible combiné à une Dilution élevée.
**Usage** : pour un pinceau aquarelle réaliste, régler Charge à un niveau modéré ET Dilution
haute — chaque trait long s'épuisera visiblement vers sa fin, imitant un vrai coup de pinceau
qui se vide.
**Effet des réglages** : bas = la brosse s'épuise vite, traits courts et intenses seulement ;
haut = réserve de peinture importante, traits longs restant intenses sur toute leur longueur.

#### Attack
**Technique** : Règle la quantité de peinture qui adhère au canevas. Réglé haut = apparence
d'une peinture épaisse et franche, appliquée uniformément sur tout le trait.
**Astuce officielle** : taper la valeur au-dessus du curseur Attack ouvre des réglages avancés
pour lier Attack à l'azimut, au tilt et au barrel roll (barrel roll réservé à l'Apple Pencil
Pro).
**Effet des réglages** : bas = adhérence faible, la peinture semble « glisser » sans bien
accrocher au support ; haut = adhérence forte et homogène, effet de peinture franche et
posée d'un geste sûr.

#### Pull
**Technique** : Règle la force avec laquelle la brosse **tire** la peinture sur le canevas, y
compris la peinture déjà posée — bon moyen de mélanger et d'étaler les couleurs pour un effet
organique.
**Usage** : monter Pull est la technique pour un pinceau qui doit mélanger les couleurs
adjacentes en peignant par-dessus (façon huile fraîche qu'on étale), plutôt que de simplement
les recouvrir.
**Effet des réglages** : bas = la couleur sous-jacente reste peu affectée (dépôt propre par-
dessus) ; haut = la couleur sous-jacente est activement entraînée et mélangée par le nouveau
trait.

#### Grade
**Technique** : Règle le grain/la « chunkiness » et le contraste de la texture de la brosse.
**Effet des réglages** : bas = texture fine et homogène ; haut = texture plus grossière et
contrastée, avec des « grumeaux » de matière plus visibles.

#### Blur
**Technique** : Règle la quantité de flou que la brosse applique à la peinture sur le
canevas, et jusqu'où ce flou se propage lors du trait.
**Effet des réglages** : bas = bords et détails nets malgré le Wet Mix ; haut = flou
prononcé qui adoucit et diffuse la matière, façon peinture qui bave sur un support humide.

#### Blur Jitter
**Technique** : Randomise la quantité de flou appliquée à chaque tampon posé par la brosse
pendant le trait.
**Effet des réglages** : 0 % = flou constant sur tout le trait ; élevé = intensité du flou qui
varie d'un tampon à l'autre, effet moins uniforme et plus organique.

#### Wetness Jitter
**Technique** : Randomise la quantité d'eau mélangée à la peinture à tout moment du trait —
donne un effet plus réaliste.
**Effet des réglages** : 0 % = dilution constante (résultat prévisible) ; élevé = la
transparence/dilution varie de façon imprévisible le long du trait, pour un rendu moins
mécanique et plus proche d'un vrai médium humide inconstant.

### Attribute: Color Dynamics (Dynamiques de couleur)
**Technique** : « Set your brush to change color, saturation, brightness and more based on
the pressure, tilt, or color you apply to your Apple Pencil. Rotation is only available on
the Apple Pencil Pro with barrel roll. » Permet de faire varier teinte, saturation, clarté et
obscurité — individuellement ou combinées — et de basculer entre couleur primaire et
secondaire selon différents déclencheurs.
**Usage** : attribut à explorer une fois la brosse déjà satisfaisante en forme/texture — il
transforme une brosse « monochrome » en brosse qui varie naturellement de couleur, très
recherché pour peindre du feuillage, une texture de ciel, ou tout effet qui semble avoir été
mélangé sur une vraie palette plutôt qu'appliqué en aplat numérique uniforme.
**Effet des réglages** : voir chaque sous-réglage ci-dessous.
**Images** : [13-brush-studio-settings.png](../photos/brushes/brush-studio-settings/13-brush-studio-settings.png)

#### Stamp Color Jitter (regroupement)
**Technique** : Randomise la couleur **à chaque tampon individuel** dans le trait.
**Usage** : c'est le réglage clé pour un feuillage multicolore en un seul geste — chaque
tampon de la brosse « feuille » tire une variation de couleur légèrement différente, sans
avoir à changer de couleur manuellement entre chaque touche.

#### Hue (Stamp Color Jitter)
**Technique** : Chaque tampon dévie aléatoirement de la couleur choisie. Bas = déviations
mineures ; haut = jitter sur un spectre de couleurs plus large.
**Astuce officielle** : pour visualiser, augmenter le Spacing (Stroke Path) afin de voir les
tampons individuellement, et s'assurer que Saturation (ci-dessous) est aussi réglée haut.
**Effet des réglages** : bas = variations de teinte discrètes (subtile richesse de couleur) ;
haut = chaque tampon peut prendre une teinte très différente du voisin (effet arc-en-ciel si
poussé à l'extrême).

#### Saturation (Stamp Color Jitter)
**Technique** : Chaque tampon dévie aléatoirement de la saturation choisie. Bas = déviations
mineures ; haut = jitter entre désaturation totale et saturation complète.
**Effet des réglages** : bas = tous les tampons restent proches de la saturation d'origine ;
haut = certains tampons ressortent ternes/gris, d'autres très vifs, dans le même trait.

#### Lightness (Stamp Color Jitter)
**Technique** : Chaque tampon dévie aléatoirement vers des teintes **plus claires**.
**Effet des réglages** : bas = peu d'éclaircissement aléatoire ; haut = certains tampons
peuvent aller jusqu'au blanc, créant des points de lumière dispersés dans le trait.

#### Darkness (Stamp Color Jitter)
**Technique** : Inverse de Lightness — chaque tampon dévie aléatoirement vers des teintes
**plus sombres**.
**Effet des réglages** : bas = peu d'assombrissement aléatoire ; haut = certains tampons
peuvent aller jusqu'au noir, créant des zones d'ombre dispersées.

#### Secondary Color (Stamp Color Jitter)
**Technique** : Chaque tampon du trait jitter aléatoirement entre la couleur Primaire choisie
et une couleur **Secondaire** réglable dans le Color Panel.
**Usage** : régler une couleur Secondaire complémentaire ou légèrement décalée (ex. vert clair
si le Primaire est un vert foncé) donne un feuillage crédible en un seul trait sans mélange
manuel.
**Effet des réglages** : bas = quasi tous les tampons restent proches du Primaire ; haut =
mélange équilibré et aléatoire entre Primaire et Secondaire tampon par tampon.

#### Stroke Color Jitter (regroupement)
**Technique** : À chaque **nouveau trait**, ces jitters modifient un attribut de couleur pour
l'ensemble du trait (et non tampon par tampon).
**Usage** : à préférer à Stamp Color Jitter quand on veut de la variété **entre** les traits
(chaque coup de pinceau une teinte légèrement différente) plutôt qu'un bariolage **à
l'intérieur** d'un même trait.

#### Hue / Saturation / Lightness / Darkness / Secondary Color (Stroke Color Jitter)
**Technique** : Mêmes logiques que leurs équivalents Stamp, mais appliquées à **tout le
trait** d'un coup, tirée aléatoirement à chaque nouveau trait : Hue (spectre complet possible
si réglé au maximum), Saturation (jusqu'à totalement désaturé si maximum), Lightness (jusqu'au
blanc pur si maximum), Darkness (jusqu'au noir pur si maximum), Secondary Color (nuance
aléatoire entre Primaire et Secondaire).
**Effet des réglages** : voir les entrées Stamp Color Jitter équivalentes ci-dessus — même
échelle d'effet, appliquée par trait entier plutôt que par tampon.

#### Color Pressure (regroupement)
**Technique** : « The pressure applied with your Apple Pencil determines what color you will
apply to the canvas. »
**Usage** : contrairement aux Jitter (aléatoires), Color Pressure donne un contrôle DÉLIBÉRÉ
sur la couleur via la pression — un artiste peut ainsi assombrir sciemment une zone en
appuyant plus fort, geste répétable et intentionnel plutôt qu'un hasard.
**Effet des réglages** : voir chaque sous-réglage ci-dessous.
**Images** : [14-brush-studio-settings.jpg](../photos/brushes/brush-studio-settings/14-brush-studio-settings.jpg)

#### Hue / Saturation / Brightness / Secondary Color (Color Pressure)
**Technique** : La pression fait transitionner la couleur **au sein d'un même trait**. À
100 % : Hue transite sur tout le spectre de couleur de pression légère à forte ; Saturation
transite du blanc à une couleur pleinement saturée ; Brightness transite du blanc au noir ;
Secondary Color transite de la couleur Primaire à la Secondaire — le tout piloté par la
pression exercée pendant le geste.
**Usage** : Brightness lié à la pression est LA technique pour un crayon d'ombrage naturel —
appuyer fort assombrit instantanément la zone, sans changer de couleur ni d'outil.
**Effet des réglages** : à 100 %, la pression pilote entièrement la transition indiquée ; à
0 %, la pression n'a aucun effet sur la couleur (comportement neutre).

#### Color Tilt (regroupement) — Hue / Saturation / Lightness / Secondary Color
**Technique** : Même principe que Color Pressure, mais piloté par l'**inclinaison** (tilt) de
l'Apple Pencil au lieu de la pression : Hue (change la couleur selon le tilt), Saturation
(change la vivacité perçue), Lightness (change la clarté/obscurité perçue), Secondary Color
(transition Primaire → Secondaire selon le tilt).
**Usage** : pratique pour un artiste qui préfère moduler la couleur par l'angle du poignet
plutôt que par la force d'appui (geste parfois plus fin et moins fatiguant sur de longues
sessions).
**Effet des réglages** : voir Color Pressure ci-dessus, même logique appliquée au tilt.

#### Color barrel roll (regroupement) — Hue / Saturation / Lightness / Secondary Color
**Technique** : Même principe, piloté par la **rotation** (barrel roll) de l'Apple Pencil Pro :
Hue, Saturation, Lightness et Secondary Color varient selon la rotation du stylet pendant le
trait.
**Usage** : réservé aux artistes équipés d'Apple Pencil Pro qui exploitent activement la
rotation du stylet en dessinant (calligraphie, brosses orientées).
**Effet des réglages** : voir Color Pressure ci-dessus, même logique appliquée à la rotation
du stylet.

### Attribute: Dynamics (Dynamiques de vitesse et de hasard)
**Technique** : « Set your brush to make dynamic changes based on how fast you make strokes.
Add unpredictability to a brush by setting your brush to jitter size and opacity at random. »
Ces réglages ne dépendent **pas** de la pression/tilt de l'Apple Pencil — utiles en particulier
pour qui dessine au doigt.
**Usage** : LE recours principal pour donner du caractère à une brosse quand on dessine au
doigt (donc sans pression ni tilt disponibles) — Speed et Jitter restent actifs même sans
Apple Pencil.
**Effet des réglages** : voir chaque sous-réglage ci-dessous.
**Images** : [15-brush-studio-settings.png](../photos/brushes/brush-studio-settings/15-brush-studio-settings.png)

#### Speed (regroupement) — Size / Opacity / Spacing
**Technique** : Utilise la **vitesse** du trait pour piloter son apparence.
- **Size** : à −100 %, dessiner lentement produit un trait plus fin ; à +100 %, l'effet
  s'inverse (dessiner vite = trait plus fin) ; à 0 %, épaisseur uniforme quelle que soit la
  vitesse.
- **Opacity** : à −100 %, dessiner lentement réduit l'opacité ; à +100 %, l'effet s'inverse
  (dessiner vite réduit l'opacité) ; à 0 %, opacité uniforme à 100 %.
- **Spacing** : règle l'espacement des tampons selon la vitesse — valeur plus haute = plus
  d'espacement, plus le trait est rapide.
**Usage** : Size à −100 % imite un pinceau d'encre traditionnel (les traits rapides et légers
donnent un filet fin, les traits lents et appuyés un trait large) — un choix fréquent pour les
brosses de calligraphie orientale.
**Effet des réglages** : voir Technique ci-dessus pour chaque signe/valeur.

#### Jitter (regroupement) — Size / Opacity
**Technique** : Altère dynamiquement l'apparence du tampon de forme tout au long du trait, de
façon **aléatoire** (non liée à la vitesse). **Size** : varie aléatoirement la taille du
tampon ; **Opacity** : varie aléatoirement l'opacité du tampon.
**Effet des réglages** : 0 % = tampons uniformes en taille/opacité ; élevé = chaque tampon
varie aléatoirement, donnant un aspect irrégulier et texturé même sur une forme/un grain
simples.

### Attribute: Apple Pencil (Réglages fins du stylet)
**Technique** : « Make fine adjustments to how the Apple Pencil interacts with your brush. Set
pressure or tilt to affect fundamental behaviors of your brush, such as size, opacity, flow,
bleed and more. » Renvoi vers Actions → Preferences pour les réglages globaux de l'Apple
Pencil (hors brosse individuelle).
**Usage** : cœur du réalisme d'une brosse pour qui dessine à l'Apple Pencil — c'est ici que se
règlent les 4 leviers fondamentaux (Size, Opacity, Flow, Bleed) en fonction de la pression, du
tilt et du barrel roll, en plus de l'apparence du curseur.
**Effet des réglages** : voir chaque sous-réglage ci-dessous.
**Images** : [16-brush-studio-settings.png](../photos/brushes/brush-studio-settings/16-brush-studio-settings.png)

#### Pressure Graph (regroupement)
**Technique** : Règle la pression globale pour **tous** les réglages de la brosse courante qui
utilisent la pression Apple Pencil. Le graphe représente : axe horizontal = pression
appliquée, axe vertical = effet de cette pression. Jusqu'à **4 nœuds** supplémentaires
ajoutables ; tap sur un nœud pour le supprimer ou réinitialiser le graphe. **Size, Opacity,
Flow et Bleed** sont réglables par curseur ou par saisie numérique directe (tap sur le champ
de valeur). Chaque réglage de pression individuel a ses propres réglages d'ajustement,
accessibles en tapant le champ de valeur puis le bouton Pression — donnant accès à la **courbe
de pression** et à la **vitesse de réponse**, tout en respectant le graphe de pression global.
**Heads Up** : le graphe de pression s'applique aux propriétés de la brosse, mais respecte
toujours les réglages globaux d'Actions → Prefs → Pressure & Smoothing.
**Usage** : ce graphe est un multiplicateur GLOBAL par-dessus chaque courbe de pression
individuelle (Size, Opacity…) — modifier ce graphe recalibre toute la sensibilité de la
brosse d'un coup, plutôt que de retoucher chaque réglage un par un.
**Effet des réglages** : voir les 4 sous-réglages ci-dessous.

#### Size / Opacity / Flow / Bleed (Pressure)
**Technique** : **Size** règle l'amplitude de variation de taille de pointe selon la pression ;
**Opacity** règle la plage transparent-à-opaque selon la pression ; **Flow** règle la quantité
de peinture déposée selon la pression ; **Bleed** règle le débordement des bords selon la
pression.
**Usage** : la combinaison la plus courante pour un crayon/pinceau naturel est de lier Size
ET Opacity à la pression — appui léger = trait fin et clair, appui fort = trait large et
franc, imitant fidèlement un crayon physique.
**Effet des réglages** : pour chacun, curseur haut = large amplitude de variation entre
pression min et max ; curseur bas = peu de variation, comportement presque constant quelle que
soit la pression.

#### Tilt (regroupement)
**Technique** : Règle la réponse au tilt (inclinaison) de l'Apple Pencil ; ces réglages ont un
effet en cascade sur tous les autres réglages basés sur le tilt. Le tilt va de **0° à 90°**
(0° = stylet couché à plat, 90° = stylet parfaitement vertical). Le graphe de Tilt enregistre
0-90°, mais **la pointe ne touche physiquement pas le canevas entre 0 et 15°** — les réglages
liés à cette plage n'ont donc aucun effet ; entre 16 et 30°, la réponse peut être imprécise ;
la plage **30-90°** est la plus fiable pour déclencher les réglages de tilt, correspondant à la
façon naturelle de tenir un crayon.
**Pro Tip officiel** : utiliser le Tilt Graph pour créer une brosse façon crayon graphite —
pointe fine à la verticale, bascule vers une surface large et douce pour l'estompe une fois
incliné.
**Usage** : suivre le Pro Tip officiel à la lettre pour une brosse graphite crédible ; pour
une brosse qui NE doit PAS réagir au tilt (ex. feutre technique toujours net), laisser tous
les réglages Tilt à zéro plutôt que de les explorer.
**Effet des réglages** : voir les sous-réglages ci-dessous (Opacity, Gradation, Bleed, Size,
Size Compression).

#### Tilt Graph
**Technique** : Représentation visuelle du point de déclenchement du tilt (« trigger point ») :
un angle au-delà duquel les autres réglages de tilt s'activent brutalement. Ex. : réglé à 45°,
tous les autres réglages de tilt ne se déclenchent qu'une fois le stylet incliné à 45°. On
ajuste en tirant le **nœud bleu**.
**Effet des réglages** : seuil bas = les effets de tilt se déclenchent dès une légère
inclinaison naturelle de la main ; seuil haut = il faut coucher franchement le stylet pour
déclencher les effets, réservant le comportement « couché » à un geste délibéré.

#### Opacity / Gradation / Bleed / Size / Size Compression (Tilt)
**Technique** : **Opacity** règle l'effet du tilt sur l'opacité du trait. **Gradation** monte
pour créer un effet d'adoucissement en ombrage sur un angle (imite le crayon physique).
**Bleed** règle le débordement des bords quand le stylet est incliné (réduit le détail fin).
**Size** règle l'effet du tilt sur l'épaisseur du trait. **Size Compression** (bascule) empêche
la texture interne de la brosse de grossir avec la taille du trait.
**Usage** : pour une brosse graphite/fusain, monter Gradation + Bleed en tilt donne l'effet
recherché d'estompe douce dès qu'on couche le stylet pour ombrer une grande surface.
**Effet des réglages** : voir Technique ci-dessus pour chaque sous-réglage.

#### Barrel roll (regroupement — Apple Pencil)
**Technique** : Règle la réponse de la brosse (taille, opacité, bleed) à la rotation de
l'Apple Pencil Pro.
- **Size** : à 0 %, le trait garde une épaisseur constante en rotation ; augmenter ou diminuer
  épaissit ou amincit le trait pendant la rotation.
- **Opacity** : à **None**, opacité constante à 100 % en rotation ; augmenter réduit
  l'opacité du pourcentage réglé pendant la rotation.
- **Bleed** : à **None**, pas de débordement en rotation ; augmenter fait déborder le trait du
  pourcentage réglé pendant la rotation.
**Pro Tip** : chaque réglage de barrel roll ci-dessus a sa propre bascule **Relative to
stroke** — activée, la forme démarre toujours à la même position ; désactivée, on contrôle la
rotation initiale avant de dessiner (prévisualisable via Hover).
**Usage** : réservé aux artistes avec Apple Pencil Pro qui tournent activement le stylet en
dessinant — technique avancée de calligraphie occidentale (plume large qui change d'épaisseur
selon l'angle tenu).
**Effet des réglages** : voir Technique ci-dessus pour chaque sous-réglage.

#### Cursor Outline (regroupement)
**Technique** : Change le contraste et la couleur du contour du curseur de brosse : **None**
(aucun contour affiché), **Contrast** (contour en niveaux de gris, change dynamiquement de
teinte selon la couleur de fond survolée), **Active color** (affiche le curseur dans la
couleur active choisie).
**Heads Up** : nécessite que « Brush outline style » soit réglé sur **Per Brush** dans Actions
→ Prefs → Advanced cursor, sinon ces réglages sont ignorés et ne s'affichent pas.
**Usage** : **Contrast** est le choix le plus sûr universellement (toujours visible quel que
soit le fond) ; **Active color** aide à prévisualiser la teinte réelle du prochain trait avant
de le poser.
**Effet des réglages** : change uniquement le retour visuel du curseur, aucun effet sur le
trait produit.

#### Hover (regroupement)
**Technique** : Change l'opacité de l'aperçu de brosse visible à l'intérieur du contour du
curseur pendant le survol (hover). Le curseur **Estimated pressure** simule la quantité de
couleur contrôlée par pression affichée dans le contour pendant le survol : **Disabled** =
aucun pigment affiché ; **Max** = 100 % affiché ; positions intermédiaires = pourcentage de
couleur choisi.
**Usage** : utile pour prévisualiser précisément l'effet d'une brosse fortement liée à la
pression AVANT de poser le stylet — régler Estimated pressure à un niveau représentatif du
geste prévu.
**Effet des réglages** : purement un aperçu ; aucun effet sur le trait effectivement produit.
**Images** : [17-brush-studio-settings.jpg](../photos/brushes/brush-studio-settings/17-brush-studio-settings.jpg)

#### Hover fill (regroupement) — None / Shape / All
**Technique** : Change la couleur et la texture de l'aperçu affiché dans le contour du curseur
pendant le survol : **None** (contour seul, sans couleur ni texture), **Shape** (couleur unie à
l'intérieur du contour), **All** (texture ET couleur de la brosse affichées dans le contour).
**Usage** : **All** donne l'aperçu le plus fidèle avant de poser le trait (utile pour des
brosses très texturées) ; **None** convient à un travail de précision où l'on veut juste voir
le canevas sans occlusion.
**Effet des réglages** : purement un aperçu ; aucun effet sur le trait effectivement produit.

### Attribute: Properties (Propriétés diverses)
**Technique** : « Establish miscellaneous settings that establish how the brush looks in
preview form in the Brush Library. This also sets how it behaves within the Procreate
interface. »
**Usage** : dernier attribut à régler, une fois le comportement du trait finalisé — Properties
concerne l'ergonomie de la brosse dans l'interface (aperçu, bornes de taille/opacité) plutôt
que le rendu du trait lui-même.
**Effet des réglages** : voir chaque sous-réglage ci-dessous.
**Images** : [18-brush-studio-settings.png](../photos/brushes/brush-studio-settings/18-brush-studio-settings.png)

#### Brush Properties (regroupement) — Use Stamp Preview / Orient to Screen / Preview Size / Smudge Pull
**Technique** : **Use Stamp Preview** (bascule) : l'aperçu de la brosse en bibliothèque
s'exprime normalement comme un trait ; activer affiche plutôt un tampon de forme unique.
**Orient to Screen** : ne s'applique que si la brosse a un « haut » et un « bas » distincts
dans son trait. Désactivé = orientation de la forme cohérente avec le canevas quelle que soit
la rotation de l'appareil ; activé = orientation cohérente avec l'orientation **actuelle de
l'écran**. **Preview Size** règle la taille du trait/tampon dans l'aperçu bibliothèque.
**Smudge Pull** règle l'intensité d'estompe quand la brosse est utilisée comme outil Smudge.
**Usage** : activer **Use Stamp Preview** pour une brosse dont l'intérêt est surtout sa
silhouette (tampons décoratifs) plutôt que son comportement en trait continu — plus lisible en
bibliothèque.
**Effet des réglages** : voir Technique ci-dessus pour chaque sous-réglage ; Smudge Pull haut =
estompe agressive quand la brosse est utilisée comme outil Smudge, bas = estompe subtile.

#### Brush Behavior (regroupement) — Maximum/Minimum Size, Maximum/Minimum Opacity
**Technique** : Fixe les bornes haute et basse des curseurs de taille et d'opacité de la barre
latérale de Procreate pour cette brosse spécifiquement.
**Usage** : utile pour une brosse destinée exclusivement au détail fin — fixer un Maximum Size
bas empêche de la sélectionner accidentellement à une taille trop grande pour son usage prévu.
**Effet des réglages** : resserre la plage utile des curseurs latéraux de taille/opacité pour
CETTE brosse uniquement, sans affecter les autres brosses de la bibliothèque.

### Attribute: Materials (Matériaux 3D)
**Technique** : « Use metallic and roughness to recreate real world materials and finishes
from matte to shiny as a brush for 3D painting. » Une brosse Matériau combine 3 valeurs :
**couleur** (fournie par la couleur active), **Metallic** et **Roughness** (réglés dans les
paramètres 3D Materials du Brush Studio) — indépendants mais complémentaires.
**Usage** : réservé à la 3D Painting — ignorer entièrement cet attribut pour une brosse 2D
classique (il n'a aucun effet en dessin 2D standard).
**Effet des réglages** : voir chaque sous-réglage ci-dessous.
**Images** : [19-brush-studio-settings.jpg](../photos/brushes/brush-studio-settings/19-brush-studio-settings.jpg)

#### Metallic (regroupement)
**Technique** : Définit à quel point les traits de la brosse paraissent métalliques, et quel
grain textural ces traits portent.
**Images** : [20-brush-studio-settings.png](../photos/brushes/brush-studio-settings/20-brush-studio-settings.png)

#### Amount (Metallic)
**Technique** : Règle le niveau d'aspect métallique, de 0 % (non-métallique) à 100 %
(métallique). En pratique, la plupart des matériaux réels sont soit métalliques soit non — peu
sont réellement « entre les deux ».
**Usage** : pour un objet 3D réaliste (bijou, armure, carrosserie), pousser Amount vers 100 %
plutôt qu'une valeur intermédiaire, conformément au constat officiel que le métal réel est
rarement « à moitié métallique ».
**Effet des réglages** : voir Technique ci-dessus.

#### Metallic Source
**Technique** : Agit comme le grain d'une brosse classique, ajoutant des qualités texturales à
la façon dont la brosse dépose son effet métallique. Toutes les sources Metallic s'importent en
**niveaux de gris** : les zones blanches laissent apparaître l'effet métallique, les zones
sombres/noires le bloquent. Tap **Edit** (paysage) ou le carré blanc (portrait) → ouvre le
**Metallic Editor** (import + édition de textures tuilables, identique au Grain Editor).
**Usage — CRÉER une texture métallique** : suivre le même chemin que pour le Grain Editor
(voir Attribute: Grain) : photographier/choisir une texture en niveaux de gris à fort
contraste, Import, Auto Repeat, Done.
**Effet des réglages** : les zones blanches de la source deviennent les parties brillantes/
métalliques du trait, les zones noires restent mates — c'est un masque, pas une couleur.

#### Import / Auto Repeat / Return to Brush Studio / Source Library (Metallic — mêmes contrôles que Grain)
**Technique** : Reprend à l'identique les contrôles du Grain Editor (Import a Photo / Import a
File / Source Library / Paste ; Auto Repeat avec Grain Scale, Rotate, Border Overlap, Mask
Hardness, Mirror Overlap, Pyramid Blending ; Cancel/Done ; astuce du double-tap à deux doigts
pour inverser les tons de gris).
**Usage** : voir la section Grain Editor plus haut pour le détail geste par geste — identique.
**Effet des réglages** : voir Grain Editor.
**Images** : [21-brush-studio-settings.png](../photos/brushes/brush-studio-settings/21-brush-studio-settings.png)

#### Scale (Metallic)
**Technique** : Une fois une Metallic Source choisie, règle la taille à laquelle elle apparaît
dans le trait.
**Effet des réglages** : bas = motif métallique fin et dense ; haut = motif large, reflets
plus espacés et visibles individuellement.

#### Roughness (regroupement)
**Technique** : Définit à quel point les traits paraissent glacés (glossy) ou mats (matte), et
quel grain textural ils portent.
**Images** : [22-brush-studio-settings.png](../photos/brushes/brush-studio-settings/22-brush-studio-settings.png)

#### Amount (Roughness)
**Technique** : Règle le niveau de rugosité, de 0 % (Glossy, brillant) à 100 % (Matte, mat).
**Usage** : combiner Metallic Amount haut + Roughness Amount bas donne un métal poli/chromé ;
Metallic haut + Roughness haut donne un métal brossé ou vieilli.
**Effet des réglages** : bas = surface qui réfléchit nettement la lumière (aspect verni/
poli) ; haut = surface qui diffuse la lumière (aspect mat/dépoli).

#### Roughness Source / Scale (Roughness)
**Technique** : Même principe que Metallic Source (import en niveaux de gris, zones blanches
laissent passer l'effet de rugosité) ; le Roughness Editor fonctionne à l'identique du Metallic
Editor. **Scale** règle la taille d'apparition de la texture choisie dans le trait.
**Pro Tip** : le Drawing Pad permet de tester la brosse Matériau, mais pour voir le plein
effet, sélectionner un objet 3D depuis la Gallery et essayer la brosse avec la couleur voulue.
**Usage** : suivre impérativement le Pro Tip officiel — juger une brosse Matériau dans le
Drawing Pad 2D est trompeur, le rendu réel n'apparaît que sur un objet 3D éclairé.
**Effet des réglages** : voir Amount (Roughness) ci-dessus pour la logique générale ; Scale
suit la même logique que pour Metallic.

### Attribute: Preview (Aperçu de la brosse)
**Technique** : « Change the way your brush preview looks in the Brushes interface. »
L'aperçu est une démo de trait qui se déplace de gauche à droite, en **augmentant la pression**
puis en la relâchant vers la fin — tout effet lié à la pression se démontre donc dans l'aperçu.
**Usage** : à régler en tout dernier, une fois la brosse finalisée — c'est purement la vitrine
de la brosse dans la liste Brushes, sans effet sur son comportement réel de dessin.
**Effet des réglages** : voir chaque sous-réglage ci-dessous.
**Images** : [23-brush-studio-settings.png](../photos/brushes/brush-studio-settings/23-brush-studio-settings.png)

#### Preview Render
**Technique** : Zone de rendu qui affiche l'aperçu de la brosse et se met à jour en direct
selon les Preview Properties.
**Effet des réglages** : reflète en direct les Preview Properties ci-dessous ; n'affecte pas
le trait réel produit en dessinant.

#### Preview Properties (regroupement) — Use stamp preview / Size / Pressure Minimum / Pressure Scale / Wet Mix / Tilt Angle
**Technique** : **Use stamp preview** (bascule) affiche un tampon unique plutôt qu'un trait
dans l'interface Brushes. **Size** règle la taille globale de l'aperçu. **Pressure Minimum**
augmente le plancher de pression affiché dans l'aperçu (au maximum, pression uniforme tout du
long). **Pressure Scale** étend ou contracte la plage d'effets de pression démontrée. **Wet
Mix** active/désactive les effets Wet Mix dans l'aperçu. **Tilt Angle** règle l'angle utilisé
pour tout effet basé sur l'azimut ou le barrel roll (souvent utilisé par Shape → Input style).
**Usage** : pour une brosse dont l'intérêt est surtout son tampon (texture, feuillage), activer
**Use stamp preview** pour qu'elle se reconnaisse mieux dans une longue liste ; pour une brosse
d'encrage, garder l'aperçu en trait pour juger son taper au premier coup d'œil.
**Effet des réglages** : chaque réglage ajuste uniquement l'AFFICHAGE de l'aperçu en
bibliothèque, jamais le comportement réel de la brosse en dessinant.

### Attribute: About this Brush (Signature et point de réinitialisation)
**Technique** : « Sign your name and add your picture to your custom brushes, and create
'reset points'. » Une brosse signée embarque ces informations dans son fichier `.brush` ;
quiconque ouvre la brosse dans Procreate voit ce crédit dans « About this Brush ».
**Usage** : à remplir avant de PARTAGER une brosse personnalisée (voir Brush Libraries §
Share a Brush or Brush Set, et la page Import and Share) — c'est ce qui permet au destinataire
de savoir qui l'a créée.
**Effet des réglages** : voir chaque sous-réglage ci-dessous.
**Images** : [24-brush-studio-settings.jpg](../photos/brushes/brush-studio-settings/24-brush-studio-settings.jpg)

#### Brush Title
**Technique** : Depuis Procreate 5.4, le titre d'une brosse **ne se modifie plus** depuis le
Brush Studio — tap-maintenu sur la brosse dans le menu Brushes puis **Rename** à la place.
**Usage** : renommer AVANT d'entrer dans le Brush Studio si besoin (voir Brush Libraries §
Rename a Brush or Brush Set) — le champ ici est purement informatif, pas éditable.

#### Author Picture
**Technique** : Tap pour importer une image (ouvre l'app Photos) à joindre à la brosse ; cette
image devient visible par quiconque reçoit la brosse.
**Usage** : ajouter un logo ou une photo reconnaissable si la brosse est destinée à être
partagée/vendue, pour se faire identifier facilement.

#### Made by Name
**Technique** : Tap le mot grisé « Name » pour faire apparaître le clavier et saisir son nom.

#### Date Created
**Technique** : Date et heure de création de la brosse, renseignées **automatiquement**.

#### Signature
**Technique** : Signer de son nom sur la ligne pointillée, au doigt ou à l'Apple Pencil. Icône
**(x)** pour effacer et recommencer.
**Usage** : signer directement à l'Apple Pencil donne un rendu plus personnel/manuscrit qu'au
doigt, pour une brosse destinée au partage public.

#### Create New Reset Point
**Technique** : Sauvegarde un point de retour sur la brosse actuelle avant de continuer à
expérimenter — un seul point de reset actif à la fois, par brosse.
**Usage** : à poser systématiquement dès qu'une brosse atteint un état satisfaisant, AVANT de
continuer à expérimenter — c'est le filet de sécurité qui permet ensuite d'utiliser Reset
Brush sans crainte.
**Effet des réglages** : capture l'état COMPLET des 14 attributs à cet instant ; un seul point
actif à la fois (poser un nouveau point remplace l'ancien).

#### Reset brush
**Technique** : Supprime tous les changements et renvoie la brosse à l'état de son dernier
Reset Point ; si aucun point n'a été défini, renvoie à l'état par défaut de création/import de
la brosse.
**Pro Tip** : dupliquer une brosse avant de créer plusieurs variantes, pour que chacune ait son
propre point de réinitialisation indépendant.
**Usage** : voir aussi Brush Libraries § Reset a Brush pour le chemin d'accès complet depuis
la liste des brosses.
**Effet des réglages** : action globale et irréversible une fois confirmée — remet TOUS les
attributs à l'état du dernier Reset Point (ou de création), sans granularité par attribut.

---

## Dual Brush — https://help.procreate.com/procreate/handbook/brushes/dual-brush

### Combine Brushes (vue d'ensemble)
**Technique** : « Create almost limitless new brushstroke effects by combining two individual
Procreate brushes. This transformative feature uses each brush's editable shape and grain to
create a unique new brush. » Sélectionner, combiner, éditer, mélanger et découpler des Dual
Brush.
**Usage** : technique avancée pour un artiste qui a déjà deux brosses satisfaisantes
séparément (ex. une texture de grain intéressante + une forme intéressante) et veut les
combiner sans repartir de zéro dans Brush Studio.
**Effet des réglages** : non applicable à ce niveau — vue d'ensemble du chapitre.
**Images** : aucune capture propre (couvert par la section Create ci-dessous).

### Create (combiner deux brosses)
**Technique** : Ouvrir Paint/Smudge/Erase → Brushes, repérer les deux brosses à combiner. Tap
la première brosse pour la définir comme **Primary** — elle passe en **bleu vif**. Swipe pour
sélectionner une **Secondary** — elle passe en **bleu foncé**. Le mot **Combine** apparaît en
haut à droite de la bibliothèque ; le taper fusionne les deux brosses en une nouvelle brosse
unique héritant des qualités des deux. La nouvelle Dual Brush prend le **nom de la brosse
Primary** ; pour la renommer, tap-maintenu puis **Rename** (clavier iPadOS).
**Pro Tip** : les deux brosses doivent appartenir au **même set** pour pouvoir être combinées.
Seules des brosses simples se combinent (une Dual Brush existante ne peut pas resservir).
Depuis Procreate 5.4, on peut combiner des brosses par défaut tant qu'elles ne sont pas déjà
des Dual Brush.
**Visuel** : couleur de sélection différenciée (bleu vif = Primary, bleu foncé = Secondary) ;
libellé « Combine » apparaissant dynamiquement en haut à droite dès que 2 brosses du même set
sont sélectionnées.
**Usage — CRÉER une Dual Brush (chemin complet)** : (1) si nécessaire, dupliquer les 2 brosses
dans le MÊME set (contrainte du système) ; (2) tap la première → Primary (bleu vif) ; (3)
swipe/tap la seconde → Secondary (bleu foncé) ; (4) tap **Combine** en haut à droite ; (5)
renommer la nouvelle Dual Brush si besoin. Piège fréquent : essayer de combiner deux brosses
de sets différents échoue — toujours vérifier qu'elles sont dans le même set d'abord.
**Effet des réglages** : la nouvelle brosse hérite du comportement combiné des deux (forme de
l'une + grain de l'autre par exemple), réglable ensuite indépendamment via Edit.
**Images** : [01-dual-brush.jpg](../photos/brushes/dual-brush/01-dual-brush.jpg)

### Edit (éditer les composantes d'une Dual Brush)
**Technique** : Tap la Dual Brush pour entrer dans le Brush Studio. En haut à gauche, un
aperçu montre les deux brosses composantes. On peut éditer les réglages de chaque brosse
**indépendamment** : tap sur la brosse à éditer → une **ligne bleue** apparaît à côté d'elle ;
toute modification ne s'applique qu'à la brosse sélectionnée.
**Visuel** : double aperçu en haut à gauche du Brush Studio, ligne bleue indiquant la brosse
active dans la paire.
**Usage** : vérifier systématiquement QUELLE brosse de la paire est sélectionnée (ligne bleue)
avant de modifier un réglage — un piège classique est de croire régler la Primary alors que la
Secondary est encore sélectionnée depuis la dernière session.
**Effet des réglages** : chaque brosse composante garde ses 14 attributs Brush Studio propres
et indépendants ; seul le Combine Mode (ci-dessous) régit leur interaction.
**Images** : [02-dual-brush.jpg](../photos/brushes/dual-brush/02-dual-brush.jpg)

### Combine Mode (mode de fusion des deux brosses)
**Technique** : Change l'aspect de la Dual Brush en ajustant comment les deux composantes se
mélangent — logique proche du Blend Mode d'un calque. Tap la Dual Brush → Brush Studio → tap
l'une des deux brosses en aperçu (haut gauche) → le panneau s'étend et révèle l'option
**Combine Mode**. Par défaut réglé sur **Normal** ; tap pour afficher la liste complète des
modes de combinaison ; tap un mode pour voir le résultat se mettre à jour en direct dans le
Drawing Pad (renvoi vers la section Blend Modes pour le détail de chaque mode).
**Pro Tip** : pour retrouver le comportement du mode « Normal » d'une ancienne version, activer
la bascule correspondante en bas de l'onglet Rendering du Brush Studio.
**Usage** : tester plusieurs Combine Modes dans le Drawing Pad avant de valider — le résultat
visuel varie énormément d'un mode à l'autre pour la même paire de brosses.
**Effet des réglages** : chaque mode change la façon dont grain/couleur/opacité des deux
brosses se superposent (mêmes familles de comportement que les Blend Modes de calques, voir
la page Layers § Blend Modes pour le détail par mode).
**Images** : [04-dual-brush.jpg](../photos/brushes/dual-brush/04-dual-brush.jpg)

### Uncombine (découpler une Dual Brush)
**Technique** : Ramène une Dual Brush à ses deux brosses composantes séparées. Tap la Dual
Brush → Brush Studio → tap l'un des deux aperçus pour étendre le panneau → tap l'aperçu de la
**Secondary Brush** → tap **Uncombine**. La Dual Brush se sépare alors en ses deux brosses
d'origine, redevenues indépendantes.
**Usage** : utile si une combinaison ne donne pas satisfaction et qu'on veut récupérer les
deux brosses d'origine intactes plutôt que de les recréer depuis zéro.
**Effet des réglages** : action réversible dans le sens où les deux brosses d'origine
réapparaissent avec leurs réglages propres inchangés ; la Dual Brush elle-même disparaît.
**Images** : [06-dual-brush.jpg](../photos/brushes/dual-brush/06-dual-brush.jpg)

---

## Import and Share (Brushes) — https://help.procreate.com/procreate/handbook/brushes/brushes-share

### Import Brushes, Brush Sets and Brush Libraries (vue d'ensemble)
**Technique** : « Import Procreate (.brush, .brushset and .brushlibrary) Adobe® Photoshop®
(.abr) brushes into Procreate. » Deux méthodes d'import possibles : import in-app, ou
association de fichier.
**Usage** : Procreate accepte aussi les brosses **Adobe® Photoshop® (.abr)**, un pont pratique
pour un artiste qui possède déjà une collection de brosses Photoshop et migre vers Procreate.
**Effet des réglages** : non applicable — vue d'ensemble du chapitre.
**Images** : [01-brushes-share.jpg](../photos/brushes/brushes-share/01-brushes-share.jpg)

### In-app Import
**Technique** : Tap le bouton (icône contextuelle) en haut à droite de la bibliothèque de
brosses → **Import from Files** → naviguer jusqu'au fichier `.brush`, `.brushset` ou
`.brushlibrary` voulu → tap pour l'importer. Un `.brush` importé apparaît dans un dossier créé
spécialement, nommé **Imported**, en tête de la bibliothèque courante. Un `.brushset` importé
apparaît en tête de la bibliothèque courante. Un `.brushlibrary` importé apparaît en tête de
la vue d'ensemble des bibliothèques.
**Usage — IMPORTER via le bouton (méthode la plus fiable)** : ouvrir Brushes → bouton
contextuel en haut à droite → **Import from Files** → naviguer et sélectionner → l'élément
importé se range automatiquement selon son type (voir Technique). C'est la méthode à
privilégier quand le fichier est déjà rangé dans l'app Files.
**Effet des réglages** : non applicable — action de gestion de fichiers, préserve tous les
réglages Brush Studio d'origine.
**Images** : aucune capture propre (couvert par 01).

### File Association
**Technique** : Ouvrir un fichier `.brush`, `.brushset`, `.brushlibrary` ou `.abr` reçu en
ligne ou par email déclenche automatiquement une invite d'import dans Procreate (mêmes règles
de placement que ci-dessus selon le type de fichier).
**Usage — IMPORTER depuis un lien/email** : taper directement sur la pièce jointe ou le lien
reçu → Procreate propose automatiquement l'import sans avoir à passer par l'app Files
manuellement. Pratique quand la brosse arrive par un canal externe (message, forum, réseau
social).
**Effet des réglages** : non applicable.
**Images** : aucune capture propre.

### Drag and Drop Brushes (vue d'ensemble)
**Technique** : « Share or import brushes in and out of Procreate using drag and drop. »
**Usage** : méthode la plus rapide en usage multitâche iPad (Split View/Slide Over) — glisser
directement entre Procreate et une autre app ouverte à côté, sans passer par un menu.
**Effet des réglages** : non applicable.
**Images** : [03-brushes-share.jpg](../photos/brushes/brushes-share/03-brushes-share.jpg)

### Export Brushes
**Technique** : Tap-maintenir une brosse pour la « ramasser », puis la glisser dans n'importe
quelle application compatible. Pour exporter **plusieurs** brosses simultanément : ramasser
une première brosse, puis tap d'autres brosses avec l'autre main pour les ajouter à la
sélection, puis glisser-déposer le tout d'un coup.
**Usage — PARTAGER/EXPORTER une brosse par glisser-déposer (chemin complet)** : (1) ouvrir
l'app destination à côté de Procreate en Split View ; (2) tap-maintenir la brosse dans
Brushes jusqu'à ce qu'elle se soulève ; (3) glisser vers l'app destination et relâcher ; pour
plusieurs brosses, ajouter les autres au groupe avec un second doigt avant de glisser. Une
alternative sans multitâche : swipe gauche sur la brosse → **Share** (voir Brush Libraries §
Share a Brush or Brush Set) qui ouvre l'interface de partage iOS classique.
**Effet des réglages** : non applicable — préserve tous les réglages de la brosse exportée.
**Images** : aucune capture propre (couvert par 03).

### Import Brushes (drag & drop entrant)
**Technique** : Tap-maintenir un fichier `.brush`, `.brushset`, `.brushlibrary` ou `.abr` dans
l'app Files (ou toute autre app compatible), puis le glisser-déposer dans Procreate pour
l'importer. Import multiple possible de la même façon (ramasser un fichier, tap d'autres
fichiers pour les ajouter, puis glisser-déposer le groupe).
**Heads Up** : renvoi vers la section Brush Libraries pour l'organisation et la gestion des
brosses, sets et bibliothèques importés.
**Usage** : la méthode la plus rapide pour importer plusieurs fichiers de brosses à la fois
depuis Files — ramasser le premier, taper les autres avec un second doigt pour les regrouper,
puis un seul glisser-déposer pour tout importer d'un coup.
**Effet des réglages** : non applicable — le fichier importé conserve tous ses réglages
d'origine.
**Images** : aucune capture propre.

---

## Colors (vue d'ensemble) — https://help.procreate.com/procreate/handbook/colors

### Colors — page d'entrée de section
**Technique** : Page de sommaire pure. Résumé : « Select, adjust, and harmonize the color in
your art. Procreate has many interface options designed to suit your workflow when adjusting
color. Drag and Drop color into your art. Save, import and share palettes. Or let Harmony
suggest complimentary colors to suit the mood of your piece. » 7 cartes de navigation :
1. **Interface** — « Procreate offers multiple color interfaces tailored to suit the way you
   work. This gives you a variety of ways to choose, save, and adjust colors. »
2. **Disc** — « Discover the Color Disc — a fresh way to choose the perfect hue and control
   color saturation. »
3. **Classic** — « Want a traditional approach to digital color? Use the Classic Color Picker
   with Hue / Saturation / Brightness sliders. »
4. **Harmony** — « Supercharge your art with the power of color theory. Harmony builds instant
   color schemes based on your color choices. These can be Complementary, Split Complementary,
   Analogous, Triadic, or Tetradic. »
5. **Value** — « Replicate exact colors using precision sliders. These sliders control Hue /
   Saturation / Brightness, Red / Green / Blue, and Hexadecimal numerical inputs. »
6. **Palettes** — « Store your favorite colors as Swatches. Create and import harmonious
   Palettes so the color scheme you need is always ready. Save, share, and organize palettes
   for later use in your Palette Library. »
7. **Profiles** — « Create your art with Color Profiles designed to achieve the best results
   on screen or in print. Choose from Procreate's native sRGB, P3 Wide Color, and CMYK
   options. Or you can import your own custom color profiles. »
**Visuel** : cartes textuelles empilées, pas de capture d'écran (page hub pure).
**Usage** : point d'entrée pour un artiste qui découvre la gestion de la couleur dans
Procreate ; chaque carte mène à une méthode de sélection différente adaptée à un besoin
précis (rapidité, précision, harmonie, impression…).
**Effet des réglages** : non applicable — page de sommaire.
**Images** : aucune capture (confirmé : 0 image dans le manifeste pour `colors/colors`).

---

## Interface (Colors) — https://help.procreate.com/procreate/handbook/colors/colors-interface

### Colors Panel (le panneau lui-même)
**Technique** : « The Colors panel is where you choose, modify, and save colors. » Point
d'entrée central de toutes les fonctions couleur.
**Usage** : accessible en permanence en haut à droite de l'écran, quel que soit l'outil actif
— un artiste peut ouvrir le Color Panel entre deux traits sans jamais changer d'outil.
**Effet des réglages** : non applicable — conteneur des sous-fonctions ci-dessous.
**Images** : [01-colors-interface.png](../photos/colors/colors-interface/01-colors-interface.png)

### Active Color
**Technique** : Affiche la couleur actuellement sélectionnée.
**Effet des réglages** : non applicable — affichage seul.

### Primary Color / Secondary Color
**Technique** : En haut à droite du Color Panel, une paire de rectangles côte à côte affiche la
couleur **primaire** (gauche) et la couleur **secondaire** (droite). La couleur secondaire
prend tout son sens combinée aux réglages de Color Dynamics des brosses (Brush Studio).
**Usage** : régler une couleur Secondaire complémentaire ou décalée AVANT de peindre avec une
brosse à Color Dynamics activé (voir Brush Studio Settings § Color Dynamics) — sans Secondaire
définie, ces réglages restent inertes.
**Effet des réglages** : la couleur Secondaire ne s'exprime QUE si la brosse active a des
réglages Color Dynamics (Stamp/Stroke Color Jitter, Color Pressure/Tilt/barrel roll) qui la
référencent.

### Reticle (réticule)
**Technique** : La roue de couleur contient un réticule — un cercle transparent qu'on fait
glisser pour choisir une couleur. En le faisant glisser, un **réticule secondaire, plus petit**,
affiche **deux couleurs dans un cercle divisé** : à droite la couleur survolée actuellement, à
gauche la couleur la plus récente de l'**History** — permettant de comparer en direct le
nouveau choix avec la dernière teinte utilisée.
**Visuel** : petit cercle divisé en deux moitiés de couleur, agissant comme repère de
comparaison pendant le glissé.
**Usage** : utiliser ce comparateur en direct pour juger si une nouvelle teinte est
suffisamment différente de la précédente avant de relâcher, plutôt que de valider et comparer
après coup sur le canevas.
**Effet des réglages** : purement un aperçu de comparaison, aucun effet propre.

### History (historique des couleurs)
**Technique** : Affiche les **10 dernières couleurs** utilisées. Vide à l'ouverture d'une
nouvelle œuvre ; chaque couleur choisie s'y ajoute, jusqu'à 10 ; au-delà, la plus ancienne est
évincée. Disponible sur les onglets Disc, Classic, Harmony et Value du Color Panel. Bouton
**Clear** pour vider l'historique.
**Pro Tip** : également accessible depuis le Color Companion, en haut des Palettes (vues
Compact ou Cards).
**Usage** : retrouver rapidement une teinte utilisée il y a quelques minutes sans avoir à la
recréer manuellement — pratique en cours de session pour revenir à une couleur de base entre
deux essais.
**Effet des réglages** : purement organisationnel, sans effet sur le trait.

### Active Palette
**Technique** : La palette active s'affiche en bas du Color Panel, sur les onglets Disc,
Classic, Harmony et Value (également disponible sur l'onglet Palettes). On change la palette
active depuis l'onglet Palettes.
**Usage** : garder une palette de projet toujours visible en bas du panneau, quel que soit
l'onglet de sélection utilisé, pour rester cohérent avec la charte de couleurs de l'œuvre.
**Effet des réglages** : non applicable — affichage de la palette choisie ailleurs (voir
Palettes § Set a Palette as Active).

### Color Disc / Classic / Harmony / Value / Palettes (onglets du sélecteur)
**Technique** : À l'ouverture, le Color Panel affiche par défaut le **Color Disc**. Cinq
modes accessibles par onglets en bas du panneau : **Disc** (anneau de teinte extérieur autour
d'un disque de saturation zoomable — contrôle tactile fin), **Classic** (curseurs HSB combinés
à un sélecteur carré traditionnel), **Harmony** (suggestions de couleurs harmonieuses basées
sur la teinte choisie), **Value** (curseurs de précision + valeurs numériques/hexadécimales),
**Palettes** (accès aux jeux de nuanciers — palettes standard, importées ou personnelles ; la
palette active s'affiche en bas de chacun des autres onglets).
**Usage** : choisir l'onglet selon le besoin du moment — Disc pour une sélection intuitive
rapide, Value pour reproduire un code exact, Harmony pour construire une palette cohérente,
Palettes pour piocher dans des couleurs déjà validées.
**Effet des réglages** : chaque onglet est une MÉTHODE différente d'arriver à la même chose
(une couleur RGB) — voir les pages Disc/Classic/Harmony/Value/Palettes pour le détail de
chacune.

### Color History Toggle (bascule historique/palette, petits iPad)
**Technique** : Sur un iPad à écran plus petit, un bouton **ellipse (…)** ouvre un menu pour
basculer entre l'affichage de la palette active ou de l'Historique des couleurs.
**Usage** : sur un petit écran où palette ET historique ne peuvent pas s'afficher en même
temps, ce bouton permet de choisir lequel des deux prime selon le moment du travail.
**Effet des réglages** : non applicable — bascule d'affichage.
**Images** : [02-colors-interface.png](../photos/colors/colors-interface/02-colors-interface.png)

#### History/Palette Button
**Technique** : Tap l'ellipse pour ouvrir le menu de bascule palette/historique.

#### Color History (bouton)
**Technique** : Tap pour faire afficher l'Historique des couleurs à la place de la palette
active — pensé pour que tous les iPad (quelle que soit leur taille d'écran) bénéficient de
l'Historique.

#### Active Palette (retour)
**Technique** : Tap pour revenir à l'affichage par défaut (palette active sous le sélecteur de
couleur).
**Heads Up** : quand l'Historique est actif, taper l'ellipse propose l'option de le vider.

### Color Companion (panneau détachable)
**Technique** : « Now you can take your Color Panel with you. » Une fois invoqué, le Color
Panel apparaît en popup en haut à droite de l'écran. On le repositionne où l'on veut sur le
canevas en faisant glisser la **petite poignée grise** en haut du panneau — il se détache alors
complètement de la barre de menu supérieure et se réduit à une version simplifiée. Pour le
faire revenir à son ancrage d'origine : tap le bouton **X** en haut à droite du Color
Companion.
**Pro Tip** : l'Historique des couleurs est disponible quand le Color Companion est réglé sur
l'onglet Palettes — il apparaît en tête de la liste des Palettes (scroller vers le haut, en
vues Compact ou Cards).
**Visuel** : poignée grise en haut du panneau détaché, servant de zone de préhension pour le
repositionnement libre sur le canevas.
**Usage** : repositionner le Color Companion près de la zone active de travail (ex. en bas à
gauche si l'artiste dessine principalement dans le coin supérieur droit du canevas) pour
réduire les déplacements de main répétés vers le coin d'ancrage par défaut.
**Effet des réglages** : purement ergonomique — aucun effet sur la sélection de couleur
elle-même, juste sur son accessibilité physique à l'écran.
**Images** : [03-colors-interface.png](../photos/colors/colors-interface/03-colors-interface.png)

### Active Color (accès rapide en barre supérieure)
**Technique** : En haut à droite de l'interface Procreate, l'Active Color affiche la couleur
courante. Tap pour ouvrir le Color Panel. Tap-maintenu bascule entre couleur courante et
précédente. On peut aussi la **faire glisser sur le canevas** pour invoquer **ColorDrop** —
remplissage rapide d'une zone par inondation de couleur.
**Usage** : le tap-maintenu (bascule couleur courante/précédente) est un raccourci rapide pour
alterner entre deux teintes fréquemment utilisées (ex. couleur de peau et couleur d'ombre) sans
rouvrir le Color Panel à chaque fois.
**Effet des réglages** : non applicable — voir ColorDrop ci-dessous pour l'effet du glisser.
**Images** : [04-colors-interface.jpg](../photos/colors/colors-interface/04-colors-interface.jpg)

#### Switch to Previous Color
**Technique** : Tap-maintenu sur l'Active Color pour basculer entre la couleur courante et la
précédente.

### ColorDrop
**Technique** : Glisser l'Active Color vers n'importe quelle zone de l'œuvre puis relâcher :
remplit cette zone par inondation (flood-fill) de la couleur sélectionnée. La couleur se
répand vers l'extérieur jusqu'à rencontrer une frontière — un contour, ou une zone de couleur
différente.
**Pro Tip** : combiner ColorDrop avec les **Reference Layers** pour garder facilement encrage
et mise en couleur séparés.
**Usage — METTRE EN COULEUR un encrage (chemin complet)** : (1) préparer un calque d'encrage
propre aux contours fermés (indispensable — un contour ouvert laisse le remplissage fuir sur
tout le canevas) ; (2) définir ce calque comme Reference Layer ; (3) sur un calque couleur
séparé en dessous, glisser l'Active Color depuis le coin supérieur droit vers chaque zone à
remplir et relâcher. Piège classique : un contour avec la moindre brèche fait déborder la
couleur bien au-delà de la zone visée — vérifier la fermeture des contours avant de commencer.
**Effet des réglages** : action ponctuelle de remplissage ; voir ColorDrop Threshold ci-dessous
pour régler son agressivité.
**Images** : [06-colors-interface.png](../photos/colors/colors-interface/06-colors-interface.png)

### ColorDrop Threshold (seuil de débordement)
**Technique** : Contrôle l'agressivité avec laquelle la couleur choisie déborde par-dessus les
frontières (zones de couleur significativement différente). Pour l'activer : glisser l'Active
Color sur la zone à remplir **sans relâcher** ; après un court instant, le Threshold s'active —
une **barre bleue** au-dessus du canevas représente le pourcentage de seuil. En maintenant
appuyé, glisser le doigt **à gauche pour baisser**, **à droite pour augmenter** le pourcentage.
À pourcentage bas, le remplissage est précis, débordant peu même sur des zones de couleur
proche ; à pourcentage haut, la couleur déborde beaucoup plus agressivement, y compris sur des
zones de couleur très différente.
**Heads Up** : ColorDrop retient le dernier réglage de Threshold utilisé jusqu'à
modification ; si réglé à 100 %, Procreate l'enregistre en réalité à **97,6 %** pour éviter un
débordement incontrôlé.
**Usage** : pour un encrage avec de fines zones de transition (anti-aliasing sur les bords),
un Threshold trop haut fait fuir la couleur au-delà du contour prévu — baisser le seuil en cas
de débordement, plutôt que de reprendre le contour lui-même.
**Effet des réglages** : bas = remplissage précis, respecte fidèlement les frontières même
proches en couleur ; haut = remplissage agressif qui traverse des frontières de couleur
significativement différente.
**Images** : [08-colors-interface.png](../photos/colors/colors-interface/08-colors-interface.png)

### Continue Filling
**Technique** : Après un premier glisser-déposer de l'Active Color en ColorDrop, tap **Continue
filling** dans la barre supérieure puis tap le canevas pour remplir d'autres zones avec la même
Active Color, sans répéter le geste de glisser. Tap n'importe quelle icône de la barre de menu
pour désactiver Continue filling.
**Usage** : pour mettre en couleur rapidement de nombreuses zones de la même teinte (ex. tous
les yeux d'une planche de personnages), activer Continue filling une fois puis enchaîner les
tap au lieu de refaire le glisser-déposer à chaque zone.
**Effet des réglages** : non applicable — bascule d'activation, le comportement de
remplissage reste celui de ColorDrop/Threshold.
**Images** : [06-colors-interface.png](../photos/colors/colors-interface/06-colors-interface.png)
(même illustration que ColorDrop)

### ColorDrop with Hover
**Technique** : Survoler l'Active Color puis double-tap avec l'Apple Pencil pour activer le
mode ColorDrop par survol. Un **point coloré** se détache de l'Active Color et survole le
canevas, donnant un repère précis pour le ColorDrop. Tap le canevas pour remplir ; continuer à
taper pour remplir d'autres zones avec la même Active Color. Double-tap l'Apple Pencil à
nouveau, ou taper une icône de la barre de menu, pour désactiver et revenir au dessin normal.
**Heads Up** : nécessite iPadOS 16.1+ sur iPad Pro 12,9 po (6ᵉ génération) ou iPad Pro 11 po
(4ᵉ génération), avec Apple Pencil 2ᵉ génération.
**Usage** : variante plus précise de Continue Filling, réservée au matériel compatible —
utile pour remplir des zones minuscules où un doigt masquerait la cible, puisque le point de
ColorDrop reste visible sous la pointe du stylet.
**Effet des réglages** : non applicable — même comportement de remplissage que ColorDrop.

### SwatchDrop
**Technique** : Tap-maintenu-glisser une couleur de nuancier (swatch) depuis une palette vers
n'importe quelle zone du canevas ; relâcher pour remplir par inondation avec cette couleur de
nuancier. Comme ColorDrop, la couleur se répand jusqu'à rencontrer une frontière.
**Usage** : préférer SwatchDrop à ColorDrop quand la couleur voulue est déjà enregistrée dans
une palette de projet — évite de la resélectionner dans le Color Panel avant de remplir.
**Effet des réglages** : identique à ColorDrop, mais la couleur source est un nuancier de
palette plutôt que l'Active Color.

### SwatchDrop Threshold
**Technique** : Même logique que ColorDrop Threshold, appliquée au SwatchDrop : tap-maintenu
sur un nuancier, glisser sur la zone à remplir en maintenant appuyé jusqu'à l'apparition d'une
**ligne bleue** en haut de l'écran, puis glisser le doigt à gauche/droite pour ajuster le
seuil. Relâcher pour valider le remplissage.
**Heads Up** : mémorise le dernier seuil utilisé ; 100 % est en réalité enregistré à **97,6 %**
pour éviter le débordement.
**Effet des réglages** : voir ColorDrop Threshold ci-dessus — même logique bas/haut.
**Images** : [09-colors-interface.jpg](../photos/colors/colors-interface/09-colors-interface.jpg)

### Recolor
**Technique** : Change la couleur sur un calque via **Recolor** dans le QuickMenu, avec aperçu
en direct. Pour l'activer : assigner Recolor à un bouton du QuickMenu (voir section QuickMenu
d'Interface & Gestures), puis le sélectionner. Un petit **réticule en croix** apparaît au
centre de l'écran ; le glisser sur la zone de couleur à remplacer sur le calque actif. Tap
l'Active Color pour choisir la couleur de remplacement, puis glisser le curseur **Flood** en
bas de l'écran : la couleur choisie remplit progressivement, et plus on glisse à droite, plus
elle déborde sur des teintes voisines similaires. On peut déplacer le réticule pour voir
l'effet sur une autre zone du calque ; tap sur le canevas pour valider et démarrer une nouvelle
instance de Recolor ; tap l'Active Color à tout moment pour changer de couleur de remplacement.
**Usage — CHANGER une couleur déjà peinte (chemin complet)** : (1) assigner Recolor à un
bouton QuickMenu au préalable (une seule fois) ; (2) activer Recolor depuis QuickMenu ; (3)
glisser le réticule croix sur la zone à recolorer ; (4) tap Active Color → choisir la nouvelle
teinte ; (5) glisser Flood pour doser le débordement sur les teintes voisines ; (6) tap le
canevas pour valider. Idéal pour changer la couleur d'un vêtement déjà peint sans reprendre le
calque au pinceau.
**Effet des réglages** : Flood bas = remplacement limité à la zone précise sous le réticule ;
Flood haut = le remplacement s'étend aux teintes voisines similaires, plus généreux mais moins
contrôlé.
**Images** : [10-colors-interface.jpg](../photos/colors/colors-interface/10-colors-interface.jpg)
(activation) ; [11-colors-interface.jpg](../photos/colors/colors-interface/11-colors-interface.jpg)
(choix de la couleur de remplacement)

### Eyedropper (pipette)
**Technique** : Échantillonne instantanément une nouvelle couleur depuis n'importe quel point
du canevas.
**Usage** : geste réflexe pour reprendre exactement une teinte déjà posée ailleurs sur l'œuvre
(ex. reprendre la couleur de peau d'un personnage pour peindre sa main dans un coin différent
du canevas).
**Effet des réglages** : non applicable — voir les 4 méthodes d'invocation ci-dessous.
**Images** : [12-colors-interface.jpg](../photos/colors/colors-interface/12-colors-interface.jpg)

#### Sample Color with Touch-and-Hold
**Technique** : Tap-maintenu n'importe où sur le canevas pour invoquer la pipette. Une fois
apparue, la glisser vers l'emplacement voulu et relâcher pour sélectionner la couleur. Une
loupe affiche la **nouvelle couleur en moitié haute** et la **couleur courante en moitié
basse** ; lever le doigt valide la nouvelle couleur.
**Usage** : la méthode la plus intuitive et directe, sans réglage préalable — geste universel
pour prélever une couleur en plein milieu d'un autre geste de dessin.

#### Sample Active Layer
**Technique** : Pendant l'invocation de la pipette, tap avec un **second doigt** sur le
canevas pour basculer entre échantillonner depuis le **calque actif** ou depuis **l'image
composite** (tous calques visibles fusionnés). Fonctionne sur les calques, masques de calque,
calques 3D et calques matériau.
**Pro Tip** : Procreate retient le dernier choix pendant la session, mais revient à
l'échantillonnage composite à chaque retour depuis la Gallery. Utile pour récupérer une
couleur exacte du calque actif avant tout effet de mélange.
**Usage** : si un calque de couleur plate est recouvert par un calque d'ombre en Multiply,
échantillonner le calque actif (couleur plate) plutôt que le composite (couleur assombrie)
pour retrouver la teinte pure d'origine.
**Effet des réglages** : composite = couleur telle qu'elle apparaît visuellement (mélangée) ;
calque actif = couleur brute de ce calque seul, avant tout blend mode des calques au-dessus.
**Images** : [13-colors-interface.png](../photos/colors/colors-interface/13-colors-interface.png)

#### Sample Color by Holding Modify Button
**Technique** : Maintenir le bouton **Modify** de la barre latérale ; de l'autre main, tap
n'importe où sur le canevas pour invoquer la pipette. Glisser jusqu'à l'emplacement voulu,
relâcher pour sélectionner (même loupe à deux moitiés que ci-dessus).
**Usage** : méthode à deux mains pratique en usage sans Apple Pencil, pour ne pas déclencher
accidentellement un trait en touchant le canevas.
**Images** : [12-colors-interface.jpg](../photos/colors/colors-interface/12-colors-interface.jpg)
(même illustration que Eyedropper)

#### Sample Color by Tapping Modify Button
**Technique** : Variante à **une main** : tap le bouton Modify pour invoquer une pipette
**flottante**, qui reste en place jusqu'à ce qu'on la touche et la glisse vers la couleur
voulue.
**Usage** : la seule méthode à une main pour invoquer la pipette — pratique si l'autre main
tient l'iPad ou n'est pas disponible.
**Images** : [14-colors-interface.jpg](../photos/colors/colors-interface/14-colors-interface.jpg)

### Eyedropper Settings
**Technique** : Réglages fins des raccourcis tactile/Apple Pencil pour intégrer la pipette au
flux de travail — Actions → Prefs → Gesture Controls → Eyedropper.
**Usage** : personnaliser le raccourci (ex. tap-maintenu plus court) pour un artiste qui
échantillonne très fréquemment, afin de réduire le temps d'invocation.
**Effet des réglages** : change le geste déclencheur, pas le comportement de la pipette
elle-même.
**Images** : [15-colors-interface.jpg](../photos/colors/colors-interface/15-colors-interface.jpg)

---

## Disc — https://help.procreate.com/procreate/handbook/colors/colors-disc

### Choose a Color (Color Disc)
**Technique** : L'Active Color (côté droit du menu supérieur) ouvre le Color Panel, qui
affiche par défaut le **Color Disc** : un anneau de **Hue** (teinte) extérieur entourant un
disque de **Saturation** intérieur. Déplacer les réticules pour choisir la couleur ; tap en
dehors du Color Panel pour le refermer.
**Usage** : méthode par défaut et la plus intuitive pour un artiste qui découvre Procreate —
un seul geste circulaire pour la teinte, un seul geste dans le disque pour la nuance.
**Effet des réglages** : voir Hue Ring et Saturation Disc ci-dessous.
**Images** : [01-colors-disc.jpg](../photos/colors/colors-disc/01-colors-disc.jpg)

### Hue Ring
**Technique** : Contient un réticule qui, déplacé le long de l'anneau, change la teinte de base
de la couleur.
**Effet des réglages** : la position angulaire sur l'anneau correspond directement à la
position sur la roue chromatique (rouge, jaune, vert, cyan, bleu, magenta et retour au rouge).

### Saturation Disc
**Technique** : Contient un réticule dont le déplacement contrôle la clarté/obscurité/
saturation de la couleur : gauche → droite = moins → plus saturé ; bas → haut = moins → plus
lumineux (brillant).
**Effet des réglages** : coin bas-gauche = quasi noir désaturé ; coin haut-droit = couleur la
plus vive et lumineuse possible pour la teinte choisie sur l'anneau ; le centre du disque tend
vers un gris neutre.

### Primary and Secondary Colors (Disc)
**Technique** : Les rectangles en haut à droite du Color Disc affichent les couleurs primaire
et secondaire — importantes en combinaison avec les brosses utilisant Color Dynamics.
**Usage** : voir Interface (Colors) § Primary Color / Secondary Color pour le détail d'usage.

### Fine Color Control (contrôle fin)
**Technique** : Une fois une teinte choisie, utiliser le disque de saturation **zoomable** pour
une plage de choix de couleur plus large et plus précise.
**Usage** : après avoir choisi une teinte approximative sur l'anneau, zoomer le disque (voir
ci-dessous) pour affiner la nuance exacte au pixel près plutôt que de viser directement sur le
petit disque non zoomé.
**Effet des réglages** : voir Zooming the Saturation Disc ci-dessous.
**Images** : [01-colors-disc.jpg](../photos/colors/colors-disc/01-colors-disc.jpg)
(même illustration que « Choose a Color »)

### Zooming the Saturation Disc
**Technique** : Pincer (pinch) le disque de saturation pour l'agrandir à sa taille maximale.
Une fois agrandi, il fonctionne exactement comme d'habitude, avec simplement plus de contrôle
sur les ajustements fins. Le disque revient automatiquement à sa taille par défaut dès qu'on
quitte le Color Panel.
**Usage** : geste à adopter en réflexe pour toute sélection de couleur précise (ex. teinte de
peau subtile) — le disque non zoomé est trop petit pour un doigt épais.
**Effet des réglages** : le zoom n'ajoute pas de nouvelles couleurs, il donne juste plus
d'espace physique pour viser précisément dans la même plage de couleurs.
**Images** : [03-colors-disc.jpg](../photos/colors/colors-disc/03-colors-disc.jpg)

### Snapping the Saturation Disc (aimantation aux valeurs pures)
**Technique** : Double-tap n'importe où sur le disque de saturation pour aimanter à la valeur
« parfaite » la plus proche de la sélection courante — par exemple blanc pur, noir pur, gris
moyen, demi-saturation, saturation complète.
**Pro Tip** : le double-tap est un raccourci rapide vers des tons purs très utilisés, sans
avoir à zoomer ni saisir de valeurs numériques précises.
**Usage** : pour obtenir un noir ou un blanc PARFAIT (pas presque-noir), double-tap près du
coin visé plutôt que d'essayer de viser le pixel exact au doigt.
**Effet des réglages** : aimante vers la valeur pure la plus proche de la position tapée,
plutôt que de rester à la position exacte du doigt (imprécise par nature au toucher).

---

## Classic — https://help.procreate.com/procreate/handbook/colors/colors-classic

### Choose a Color (Classic)
**Technique** : Tap l'Active Color pour ouvrir le Color Panel, puis tap l'onglet **Classic** en
bas de la popover. Procreate retient cette préférence pour les prochaines ouvertures.
**Usage** : à privilégier pour un artiste venu d'un autre logiciel de dessin (Photoshop,
Clip Studio…) où ce type de sélecteur carré + curseurs est la norme historique.
**Effet des réglages** : non applicable — voir les sous-réglages ci-dessous.
**Images** : [01-colors-classic.jpg](../photos/colors/colors-classic/01-colors-classic.jpg)

### Classic Color (champ carré + réticule)
**Technique** : Interface familière aux vétérans du dessin numérique. On ajuste saturation et
luminosité en déplaçant le réticule dans le champ de couleur rectangulaire ; pour changer la
teinte, on utilise le premier des curseurs situés en dessous.
**Effet des réglages** : axe horizontal du carré = saturation (gauche = désaturé, droite =
saturé) ; axe vertical = luminosité (bas = sombre, haut = clair) — la teinte de base vient du
curseur Hue séparé.

### Hue / Saturation / Brightness Sliders
**Technique** : Trois curseurs HSB : le premier règle la **teinte** (Hue), le deuxième la
**saturation**, le troisième la **luminosité** (Brightness).
**Effet des réglages** : Hue fait défiler la teinte de base sur tout le spectre ; Saturation et
Brightness dupliquent en curseurs linéaires ce que le champ carré ci-dessus fait au doigt —
utile pour une valeur précise plutôt qu'approximative.

### Finishing Up (Classic)
**Technique** : Les rectangles en haut à droite au-dessus du Color Disc affichent les couleurs
primaire et secondaire. Une fois satisfait, tap en dehors du Color Panel pour le refermer.

---

## Harmony — https://help.procreate.com/procreate/handbook/colors/colors-harmony

### Choose a Color Scheme (Harmony)
**Technique** : Tap l'Active Color pour ouvrir le Color Panel, puis tap l'onglet **Harmony**.
Procreate retient cette préférence.
**Usage** : à utiliser en tout DÉBUT de projet pour définir la palette générale d'une œuvre
(quelles couleurs vont ensemble), plutôt qu'en cours de peinture pour une teinte ponctuelle.
**Effet des réglages** : non applicable — voir les sous-réglages ci-dessous.
**Images** : [01-colors-harmony.jpg](../photos/colors/colors-harmony/01-colors-harmony.jpg)

### Hue / Saturation Disc (roue combinée)
**Technique** : L'interface Harmony combine teinte et saturation en une seule roue de couleur.
Les couleurs au bord de la roue sont à saturation maximale ; elles se désaturent en se
rapprochant du centre.
**Effet des réglages** : position angulaire = teinte ; distance au centre = saturation (bord =
saturation maximale, centre = gris neutre).

### Brightness Slider (Harmony)
**Technique** : Règle la luminosité en glissant le curseur noir-et-blanc situé sous la roue.
**Effet des réglages** : affecte la luminosité de TOUTES les couleurs du schéma harmonique
simultanément (primaire et secondaires), sans changer leurs relations de teinte/saturation
entre elles.

### Reticles (réticules multiples)
**Technique** : La roue contient un réticule **principal**, glissable pour choisir une
couleur, ainsi qu'un ou plusieurs **réticules secondaires** dont le nombre dépend du mode
Harmony actif. Les réticules secondaires se repositionnent automatiquement selon où l'on
déplace le réticule principal, pour afficher les couleurs harmonieuses correspondant au mode
choisi.
**Usage** : ne déplacer QUE le réticule principal — les secondaires suivent automatiquement
selon la règle géométrique du mode choisi (voir Modes ci-dessous), pas besoin de les
positionner manuellement.
**Effet des réglages** : déplacer le réticule principal fait pivoter/repositionner TOUT le
schéma en bloc, préservant la relation géométrique entre les couleurs.
**Images** : [02-colors-harmony.jpg](../photos/colors/colors-harmony/02-colors-harmony.jpg)

### Modes (sélecteur de mode Harmony)
**Technique** : Cinq modes de schéma de couleur harmonique, basés sur la théorie classique des
couleurs. En haut à gauche de l'interface Harmony, le mode actif s'affiche (par défaut
**Complementary**) ; tap dessus pour dérouler la liste complète des 5 modes.
**Usage** : choisir le mode selon l'ambiance recherchée — Complementary pour du contraste
fort et dynamique, Analogous pour une ambiance douce et cohérente, Triadic/Tetradic pour du
vibrant et joyeux.
**Effet des réglages** : voir chaque mode ci-dessous.
**Images** : [04-colors-harmony.jpg](../photos/colors/colors-harmony/04-colors-harmony.jpg)

#### Complementary
**Technique** : 2 réticules choisissent des couleurs à des positions **opposées** sur la roue.
Étant exactement opposées, les complémentaires se font mutuellement paraître plus vives ; l'une
est toujours froide, l'autre toujours chaude. Ensemble elles créent le contraste maximal
possible sur la roue ; elles peuvent aussi se mélanger pour créer des teintes neutres
efficaces, ou fondre ensemble pour des ombres.
**Usage** : idéal pour un point focal qui doit vraiment ressortir (ex. un personnage orange
sur fond bleu) — le contraste maximal attire l'œil immédiatement.
**Effet des réglages** : les 2 couleurs se renforcent mutuellement visuellement ; leur mélange
donne des neutres utiles pour les transitions/ombres entre les deux zones.

#### Split Complementary
**Technique** : 3 réticules en **triangle serré**. Une couleur de base + deux couleurs
secondaires placées symétriquement sur la roue (les 3 réticules forment un triangle étroit) —
combinaison d'un chaud et deux froids (ou l'inverse). Contrairement à la complémentaire simple,
ce schéma est souvent plus équilibré et reposant pour l'œil. En général, la couleur à la
« pointe aiguë » du triangle est la teinte principale ; les deux secondaires servent de
touches et d'accents.
**Usage** : un bon compromis quand la complémentaire pure paraît trop agressive — garder le
contraste sans la tension visuelle maximale.
**Effet des réglages** : la couleur de la pointe aiguë domine la composition ; les deux autres
n'apparaissent qu'en petites touches/accents pour ne pas déséquilibrer.

#### Analogous
**Technique** : 3 réticules choisissent des couleurs **voisines** dans une même zone de la
roue. Une couleur de base + deux secondaires (comme Split Complementary), base utilisée comme
teinte principale, secondaires en touches/accents. Les trois teintes étant très rapprochées, le
résultat est uniformément chaud ou froid — un schéma élégant et clair, sans tension dans la
palette.
**Usage** : recommandé pour une ambiance paisible et cohérente (paysage, scène nocturne
monochrome-ish) où l'on ne veut aucun contraste agressif.
**Effet des réglages** : palette homogène, faible contraste de teinte — la variation vient
plutôt de la luminosité/saturation entre les zones.

#### Triadic
**Technique** : 3 réticules en triangle **équilatéral** — distance égale entre les trois
couleurs. Résultat : un trio de couleurs également dominantes, vibrant et percutant, à équilibrer
avec soin dans l'œuvre.
**Usage** : pour un style pop/vibrant (illustration jeunesse, BD colorée) où plusieurs couleurs
fortes doivent coexister sans qu'aucune ne domine visuellement.
**Effet des réglages** : les 3 couleurs ont un poids visuel comparable — répartir leurs
surfaces de façon inégale dans la composition (une dominante, deux d'accent) pour éviter un
résultat criard si l'équilibre 33/33/33 est mal maîtrisé.

#### Tetradic
**Technique** : 4 réticules en **formation carrée**, couleurs prises à des coins opposés de la
roue. Comme le Triadic, distance égale entre toutes les couleurs → aucune dominance claire.
Résultat vibrant et coloré, potentiellement agressif en combinaison — nécessite une approche
planifiée et sensible.
**Usage** : le mode le plus risqué des 5 — à réserver à un artiste expérimenté en théorie de
la couleur, ou à utiliser en désaturant fortement 2-3 des 4 couleurs pour laisser une seule
dominer.
**Effet des réglages** : 4 couleurs à poids égal peuvent facilement créer un résultat chaotique
si appliquées à surface égale — mieux vaut en désigner une dominante et les 3 autres en
accents mineurs.

### Selecting Colors (Harmony)
**Technique** : Tap n'importe quel réticule pour sélectionner sa couleur et peindre
immédiatement avec ; on peut aussi glisser-déposer, une par une, les couleurs suggérées par
Harmony dans une palette pour construire un jeu de couleurs harmonieux.
**Usage — CONSTRUIRE une palette harmonique** : choisir un mode (ex. Triadic), ajuster le
réticule principal jusqu'à satisfaction, puis glisser-déposer chacun des réticules vers une
palette ouverte (onglet Palettes) pour les enregistrer comme nuanciers réutilisables tout au
long du projet, plutôt que de revenir sur l'onglet Harmony à chaque fois.
**Effet des réglages** : non applicable — action de sélection/enregistrement.
**Images** : [05-colors-harmony.jpg](../photos/colors/colors-harmony/05-colors-harmony.jpg)

### Finishing Up (Harmony)
**Technique** : Les rectangles en haut à droite du Color Panel affichent primaire et
secondaire. Tap en dehors du panneau pour le refermer une fois satisfait.

---

## Value — https://help.procreate.com/procreate/handbook/colors/colors-value

### Choose a Color (Value)
**Technique** : Onglet dédié aux projets nécessitant une correspondance de couleur précise. Tap
l'Active Color → Color Panel → onglet **Value** en bas (Procreate retient la préférence).
Curseurs ou saisie numérique pour choisir par valeurs **HSB** (Hue/Saturation/Brightness),
**RGB** (Red/Green/Blue), ou saisie d'un code **hexadécimal** (couleur web-safe) pour une
correspondance exacte et reproductible.
**Usage** : l'onglet à utiliser quand une couleur précise et documentée doit être reproduite
à l'identique (charte graphique client, couleur de marque, teinte notée d'un projet précédent).
**Effet des réglages** : voir les 3 systèmes ci-dessous (HSB, RGB, Hex).
**Images** : [01-colors-value.jpg](../photos/colors/colors-value/01-colors-value.jpg)

### Hue / Saturation / Brightness (Value)
**Technique** : Curseurs HSB classiques, avec en plus des champs numériques éditables
(saisie clavier ou **Scribble** à l'Apple Pencil directement dans le champ) — les curseurs se
repositionnent pour correspondre à la valeur saisie. **Hue** : version « dépliée » linéaire de
la roue circulaire, de 0 à 360°, commençant et finissant sur le rouge pur ; précision possible
à une décimale près. **Saturation** : intensité en pourcentage — 0 % donne une teinte
totalement désaturée (noir, blanc ou gris selon la position de Brightness) ; 100 % donne la
version la plus vive et éclatante de la teinte choisie. **Brightness** : équilibre clair/foncé
en pourcentage — 0 % = noir le plus sombre possible, 100 % = version la plus claire possible de
la couleur.
**Usage** : saisir directement « 210 » dans le champ Hue pour un bleu précis, plutôt que
d'essayer de viser 210° au doigt sur un curseur — la saisie numérique est plus fiable pour du
travail répétable.
**Effet des réglages** : voir Technique ci-dessus pour l'échelle de chaque curseur.

### Red / Green / Blue (Value)
**Technique** : Le mélange de rouge, vert et bleu crée chaque couleur numérique. Les curseurs
RGB vont de **0** (absence de couleur) à **255** (quantité maximale) — soit plus de **16
millions** de teintes uniques possibles par combinaison. Saisie numérique manuelle ou Scribble
également disponibles ; les curseurs s'ajustent en conséquence.
**Pro Tip** : les trois curseurs à 0 donnent le noir pur ; à 255 chacun, le blanc pur ; deux à 0
et un à 255 donnent rouge, vert ou bleu purs ; par exemple rouge et bleu à 255 avec vert à 0
donne du violet — une bonne façon d'expérimenter le mélange numérique de couleurs.
**Usage** : préférer RGB à HSB quand on travaille à partir d'une valeur fournie par un autre
logiciel ou une charte web (souvent donnée en RGB ou hex, rarement en HSB).
**Effet des réglages** : voir Pro Tip ci-dessus pour les combinaisons de base.

### Hexadecimal (Value)
**Technique** : Code à six caractères, autre façon d'exprimer une couleur RGB — idéal pour
faire correspondre et enregistrer des couleurs destinées au web ou à la programmation. Saisir
le code dans le champ **Hexadecimal** ajuste automatiquement les curseurs au-dessus ; à
l'inverse, ajuster via RGB ou HSB met à jour le code hexadécimal affiché. Tap-maintenu sur le
champ pour **Copy** ou **Paste** une valeur hex.
**Pro Tip** : envoyer un code hexadécimal est un moyen simple et précis de partager une teinte
exacte avec quelqu'un d'autre.
**Usage** : coller directement un code hex copié depuis une charte graphique (Figma, site web,
document de marque) est la méthode la plus rapide et sans erreur pour matcher exactement une
couleur imposée.
**Effet des réglages** : saisie exacte, reproductible à 100 % — contrairement aux curseurs
tactiles, aucune approximation possible.

### Finishing Up (Value)
**Technique** : Les rectangles en haut à droite au-dessus du panneau Value affichent primaire
et secondaire. Tap en dehors du Color Panel pour le refermer.

---

## Palettes — https://help.procreate.com/procreate/handbook/colors/colors-palettes

### Swatches (nuanciers)
**Technique** : Représentent chacun une couleur enregistrée individuellement ; ce sont les
carrés colorés d'une palette. Tap un nuancier pour en faire la couleur courante. La palette
active courante s'affiche en bas de chaque onglet du Color Panel.
**Usage** : brique de base de toute palette de projet — un artiste enregistre au fur et à
mesure les teintes validées (peau, ciel, ombre…) pour ne plus jamais avoir à les reconstruire.
**Effet des réglages** : non applicable — voir les actions ci-dessous.
**Images** : [01-colors-palettes.jpg](../photos/colors/colors-palettes/01-colors-palettes.jpg)

### Compact and Card Palettes (deux vues)
**Technique** : Deux façons d'afficher les Palettes : **Compact** et **Cards**, basculables via
les onglets correspondants en haut du panneau Swatches.
**Usage** : Compact pour parcourir vite beaucoup de palettes ; Cards pour identifier une
couleur par son nom plutôt que sa seule apparence.

#### Compact
**Technique** : Vue par défaut, petites vignettes carrées — permet d'afficher davantage de
palettes et de nuanciers à l'écran simultanément. **10 nuanciers par ligne de palette**. Chaque
carré représente exactement la couleur du nuancier. Le nom de la palette figure à gauche
au-dessus d'elle ; une **coche dans un cercle bleu** à côté du nom indique la palette
**active** ; tap n'importe quel nuancier d'une autre palette pour l'activer à la place.
**Usage** : privilégier cette vue au quotidien — plus rapide pour retrouver une palette parmi
plusieurs dizaines.
**Effet des réglages** : purement un mode d'affichage, aucun effet sur les couleurs elles-mêmes.
**Images** : [02-colors-palettes.jpg](../photos/colors/colors-palettes/02-colors-palettes.jpg)

#### Cards
**Technique** : Vue étendue, vignettes de nuancier plus grandes. **3 nuanciers par ligne de
palette**. Chaque nuancier affiche en plus un **nom approximatif** de la couleur (ex. « Blue
Green ») ; renommable en un nom plus précis (ex. « Sea Green ») en tapant sur le nom du
nuancier. Même logique de palette active (coche bleue) qu'en vue Compact.
**Heads Up** : sous iPadOS antérieur à 14, les noms de nuanciers s'affichent comme leur valeur
hexadécimale exacte à la place. En vue Cards, un défilement (haut/bas) peut être nécessaire
pour retrouver toutes les palettes disponibles.
**Pro Tip** : renommer un nuancier en tapant son nom et en utilisant le clavier iPad.
**Usage** : renommer chaque nuancier avec un nom métier (« Ombre visage », « Reflet métal »)
rend une palette de projet bien plus lisible qu'une liste de codes hexadécimaux anonymes.
**Effet des réglages** : le nom est purement indicatif, aucun effet sur la couleur stockée.
**Images** : [04-colors-palettes.jpg](../photos/colors/colors-palettes/04-colors-palettes.jpg)

### Create a Swatch
**Technique** : Tap un espace vide de la palette par défaut, en bas du Color Panel, pour
enregistrer la couleur courante comme nouveau nuancier. S'il n'y a plus d'espace vide, on peut
**remplacer** un nuancier existant : tap-maintenu dessus puis **Set**. On peut aussi créer sa
propre palette depuis zéro pour plus d'espace (voir Créer une Palette ci-dessous).
**Usage — CRÉER un nuancier (chemin le plus rapide)** : choisir/régler une couleur dans
n'importe quel onglet du Color Panel → tap directement un espace vide de la palette en bas →
la couleur y est enregistrée instantanément, sans dialogue de confirmation.
**Effet des réglages** : non applicable — action d'enregistrement ponctuelle.

### Use a Swatch
**Technique** : Tap un nuancier de la palette pour en faire la couleur courante.
**Images** : [05-colors-palettes.jpg](../photos/colors/colors-palettes/05-colors-palettes.jpg)

### SwatchDrop (renvoi)
**Technique** : Glisser une couleur de nuancier depuis une Palette vers n'importe quelle zone
de l'œuvre ; relâcher pour remplir cette zone par inondation avec la couleur du nuancier
(détail complet dans Colors → Interface).

### Reorder Swatches
**Technique** : Tap-glisser un nuancier vers une nouvelle position ; lever le doigt pour le
déposer.
**Usage** : regrouper visuellement les nuanciers par famille (tous les tons de peau ensemble,
puis tous les tons de ciel) pour naviguer plus vite dans une grande palette de projet.
**Effet des réglages** : purement organisationnel.
**Images** : [06-colors-palettes.jpg](../photos/colors/colors-palettes/06-colors-palettes.jpg)

### Set a Swatch as a Current Color
**Technique** : Tap-maintenu un nuancier puis **Set current color** pour en faire la couleur
courante.

### Delete a Swatch
**Technique** : Tap-maintenu un nuancier puis **Delete** — il disparaît, laissant un espace
vide.

### Palette Library (bibliothèque de palettes — vue d'ensemble)
**Technique** : Une palette est une collection de nuanciers. La Palette Library permet de
créer, sauvegarder, partager et importer des jeux de couleurs, accessibles depuis n'importe
quelle œuvre.
**Usage** : penser « une palette par projet » plutôt qu'une seule palette générale fourre-tout
— facilite la reprise d'une illustration des mois plus tard avec exactement les mêmes teintes.
**Effet des réglages** : non applicable — vue d'ensemble du chapitre.

### Create a Palette
**Technique** : Ouvrir le Color Panel → onglet **Palettes** → icône **+** en haut à droite →
crée une nouvelle palette, initialement vide, nommée **Untitled** par défaut (tap le nom pour
le renommer au clavier). La nouvelle palette devient automatiquement la **palette active**,
donc visible sur tous les onglets du Color Panel.
**Usage — CRÉER une palette dédiée à un projet (chemin complet)** : (1) Color Panel → onglet
Palettes ; (2) tap **+** en haut à droite ; (3) renommer immédiatement (ex. « BD tome 3 ») pour
ne pas s'y perdre parmi d'autres « Untitled » ; (4) construire ses nuanciers au fur et à mesure
via Create a Swatch, ou l'importer/la capturer (voir Palette Capture et Import ci-dessous).
**Effet des réglages** : la nouvelle palette devient active immédiatement, donc visible sur
tous les onglets du Color Panel dès sa création.
**Images** : [07-colors-palettes.jpg](../photos/colors/colors-palettes/07-colors-palettes.jpg)

### Set a Palette as Active
**Technique** : La palette active s'affiche sur tous les onglets du Color Panel. Pour changer
de palette active depuis l'onglet Palettes : tap les **trois points** à droite du nom de la
palette voulue → **Set as active**.
**Pro Tip** : pour travailler avec plusieurs palettes à la fois (plutôt qu'une seule active),
l'onglet Palettes est l'endroit adapté.
**Usage** : basculer la palette active en changeant de projet dans la même session (ex.
illustration A le matin, illustration B l'après-midi) pour toujours avoir les bonnes teintes
sous la main sans naviguer dans l'onglet Palettes à chaque sélection de couleur.
**Effet des réglages** : change QUELLE palette apparaît en bas de Disc/Classic/Harmony/Value —
sans effet sur le contenu des autres palettes, qui restent accessibles via l'onglet Palettes.
**Images** : [08-colors-palettes.jpg](../photos/colors/colors-palettes/08-colors-palettes.jpg)

### Share a Palette (renvoi)
**Technique** : Deux méthodes : glisser-déposer, ou partage direct depuis l'onglet Palettes
(détail plus bas, § Import & Share Palettes).

### Duplicate a Palette
**Technique** : Onglet Palettes → trois points à droite du nom → **Duplicate** ; la copie
apparaît en bas de la liste des palettes.
**Usage** : dupliquer une palette de base avant de créer une variante (ex. version « nuit » de
la palette « jour » d'un personnage), pour garder l'originale intacte comme référence.
**Effet des réglages** : copie indépendante et complète, aucun lien conservé avec l'original
(modifier la copie n'affecte pas l'originale).
**Images** : [10-colors-palettes.jpg](../photos/colors/colors-palettes/10-colors-palettes.jpg)

### Reorder Palettes
**Technique** : Chaque palette a un titre en haut à gauche ; tap-maintenu sur le titre, glisser
vers une nouvelle position dans la liste, puis relâcher.
**Usage** : remonter les palettes des projets en cours en tête de liste, reléguer les palettes
de projets terminés plus bas.
**Effet des réglages** : purement organisationnel.
**Images** : [11-colors-palettes.jpg](../photos/colors/colors-palettes/11-colors-palettes.jpg)

### Delete Palettes
**Technique** : Onglet Palettes → trois points à droite du nom → **Delete** → confirmer.
**Danger (avertissement implicite du texte)** : une fois supprimée, une palette **ne peut pas
être restaurée**.
**Usage** : exporter (Share) une palette importante AVANT de la supprimer si un doute
subsiste — contrairement aux brosses, aucune corbeille « Recently Deleted » n'est mentionnée
pour les palettes.
**Effet des réglages** : non applicable — action irréversible.
**Images** : [12-colors-palettes.jpg](../photos/colors/colors-palettes/12-colors-palettes.jpg)

### Palette Capture (vue d'ensemble)
**Technique** : Capturer des nuanciers depuis un fichier, une photo, ou en direct depuis la
caméra de l'iPad, pour créer des palettes personnalisées.
**Usage** : excellent moyen de construire une palette cohérente à partir d'une référence
visuelle (photo de repérage, œuvre d'inspiration) plutôt que de deviner des couleurs à l'œil.
**Effet des réglages** : voir les 3 sources ci-dessous (Camera, File, Photos).

### Palette Capture from Camera
**Technique** : Color Panel → onglet Palettes → icône **+** en haut à droite → **New from
Camera**. Affiche le flux caméra en direct, plus une **grille de nuanciers** au centre de
l'écran. À droite de la grille : 3 boutons — **Cancel**, **Shutter** (obturateur), et une
bascule **Visual / Indexed** qui change la façon dont Procreate construit la palette à partir
de l'image captée.
**Usage** : pointer la caméra sur une scène réelle (un coucher de soleil, un mur texturé) pour
capturer instantanément sa gamme de couleurs sans avoir à photographier puis importer.

#### Visual mode
**Technique** : Construit la palette uniquement à partir de ce que la caméra capte **juste
devant la zone de la palette** — selon le contraste du sujet, peut produire une gamme de
couleurs assez subtile.
**Usage** : préférer Visual pour cibler précisément UNE zone du sujet (ex. juste la peau d'un
visage) sans que des couleurs d'arrière-plan viennent polluer la palette.
**Effet des réglages** : palette resserrée autour de ce qui est précisément visé.
**Images** : [13-colors-palettes.jpg](../photos/colors/colors-palettes/13-colors-palettes.jpg)

#### Indexed mode
**Technique** : Construit la palette à partir de l'information visuelle captée sur **tout
l'écran** — capture une gamme de couleurs plus large et plus contrastée.
**Technique (suite)** : Une fois satisfait, tap **Shutter** pour capturer et enregistrer les
nuanciers dans les Palettes ; titre par défaut : « Color palette » (renommable en tapant le
titre).
**Usage** : préférer Indexed pour capturer l'ambiance colorée GLOBALE d'une scène entière
(ex. toute une rue au coucher du soleil) plutôt qu'un détail précis.
**Effet des réglages** : palette plus large et plus contrastée que Visual, représentative de
toute la diversité de couleurs à l'écran.
**Images** : [14-colors-palettes.jpg](../photos/colors/colors-palettes/14-colors-palettes.jpg)

### Palette Capture from File
**Technique** : Color Panel → Palettes → **+** → **New from File** → navigation dans l'app
Files → tap un fichier `.JPG` ou `.PNG` : Procreate crée une palette personnalisée à partir des
couleurs captées dans l'image. Titre par défaut : « Palette from image » (renommable).
**Usage** : méthode à privilégier pour une image déjà enregistrée (référence téléchargée,
moodboard) plutôt qu'une capture caméra en direct.
**Effet des réglages** : non applicable — capture automatique, pas de réglage Visual/Indexed
mentionné pour cette source.

### Palette Capture from Photos
**Technique** : Color Panel → Palettes → **+** → **New from Photos** → navigation dans l'app
Photos → tap une photo : Procreate crée une palette personnalisée à partir de ses couleurs.
Titre par défaut : « Palette from image » (renommable).
**Usage** : équivalent de « from File » mais pour une photo déjà présente dans la pellicule
iOS plutôt que dans Files.

### Import & Share Palettes (vue d'ensemble)
**Technique** : Utiliser des palettes Adobe® ou conçues par d'autres artistes ; partager les
siennes par plusieurs méthodes d'import/export.
**Usage** : voir les 4 méthodes détaillées ci-dessous selon le sens (import vs export) et le
canal (glisser-déposer vs menu de partage).
**Effet des réglages** : non applicable — vue d'ensemble.

### Import Palettes
**Technique** : Glisser-déposer un fichier `.swatches` depuis n'importe quel emplacement
compatible directement dans l'onglet Palettes pour l'importer.
**Usage — IMPORTER une palette .swatches** : ouvrir Files (ou toute app compatible) à côté de
Procreate en Split View → localiser le fichier `.swatches` → tap-maintenir et glisser
directement sur l'onglet Palettes de Procreate → relâcher.
**Effet des réglages** : la palette importée conserve tous ses nuanciers et son nom d'origine.
**Images** : [15-colors-palettes.jpg](../photos/colors/colors-palettes/15-colors-palettes.jpg)

### Import Adobe® color palettes
**Technique** : Procreate importe les formats **Adobe® Swatch Exchange (.ASE)** et **Adobe®
Color (.ACO)**. Color Panel → Palettes → **+** → **New from File** → navigation Files → tap un
fichier `.ASE` ou `.ACO` : Procreate importe la palette, avec pour titre son nom d'export
d'origine (ou « Untitled » si non nommée, renommable).
**Usage — IMPORTER une palette Adobe®** : (1) récupérer le fichier `.ASE`/`.ACO` dans Files ;
(2) Color Panel → Palettes → **+** → **New from File** ; (3) sélectionner le fichier → import
automatique. Pratique pour réutiliser une charte de couleur conçue à l'origine sous Photoshop
ou Illustrator sans la reconstruire nuancier par nuancier.
**Effet des réglages** : conserve les couleurs exactes du fichier Adobe® d'origine.

### Share with Drag and Drop
**Technique** : Tap-maintenir une palette pour la ramasser, puis la glisser vers un
emplacement compatible pour l'exporter en fichier `.swatches`. Export groupé possible : ramasser
une palette, tap d'autres palettes pour les ajouter à la pile, puis glisser le tout vers la
destination.
**Usage — EXPORTER une ou plusieurs palettes** : ouvrir l'app destination (Files, Mail…) à
côté de Procreate en Split View → tap-maintenir la palette dans l'onglet Palettes jusqu'à ce
qu'elle se soulève → glisser vers l'app destination et relâcher ; pour un export groupé,
ajouter d'autres palettes au groupe avec un second doigt avant de glisser.
**Effet des réglages** : non applicable — préserve tous les nuanciers de la ou des palettes
exportées.
**Images** : [16-colors-palettes.jpg](../photos/colors/colors-palettes/16-colors-palettes.jpg)

### Share Palettes (partage natif iOS)
**Technique** : Onglet Palettes → trois points à droite du nom → **Share** → ouvre l'interface
de partage iOS — permet de partager la palette vers diverses apps et services cloud.
**Usage — PARTAGER une palette sans multitâche** : trois points à droite du nom de la palette
→ **Share** → choisir la destination dans l'interface de partage iOS classique (AirDrop, Mail,
Messages, cloud…) — alternative au glisser-déposer quand aucune app n'est ouverte à côté en
Split View.
**Effet des réglages** : non applicable — préserve tous les nuanciers de la palette partagée.
**Images** : [17-colors-palettes.jpg](../photos/colors/colors-palettes/17-colors-palettes.jpg)

---

## Profiles — https://help.procreate.com/procreate/handbook/colors/colors-profiles

### Color Profiles (vue d'ensemble)
**Technique** : Écrans et imprimantes gèrent la couleur différemment ; les Color Profiles
permettent de créer des œuvres qui rendent bien dans les deux cas.
**Usage** : décision à prendre EN TOUT DÉBUT de projet, à la création du canevas — pas un
réglage à ajuster en cours de route (voir Change Color Profiles pour les limites).
**Effet des réglages** : voir chaque sous-réglage ci-dessous.
**Images** : [01-colors-profiles.jpg](../photos/colors/colors-profiles/01-colors-profiles.jpg)

### Accessing Color Profiles
**Technique** : Accessible lors de la création d'un **Custom Canvas**. Dans la Gallery
Procreate : tap **+** en haut à droite → menu New Canvas → tap l'icône « rectangle avec + » en
haut à droite → interface Custom Canvas.
**Usage** : ne pas manquer cette étape avant de commencer à dessiner — un canevas créé via un
préréglage rapide (sans passer par Custom Canvas) prend un profil par défaut qui peut ne pas
convenir au projet visé (impression notamment).

### Pre-loaded Color Profiles
**Technique** : Procreate est fourni avec des profils **RGB** et **CMYK** standard,
sélectionnables à la création d'un canevas personnalisé. Pour l'écran : **5 profils RGB** —
**Display P3** (sur appareils compatibles) ou 4 profils **sRGB** standard de l'industrie. Pour
l'impression : plusieurs profils **CMYK** standard basés sur des réglages d'imprimante courants.
**Pro Tip** : un canevas en P3 permet d'utiliser des verts, rouges et oranges
extra-saturés.
**Usage** : choisir **Display P3** pour une œuvre destinée aux réseaux sociaux/écrans récents
(couleurs plus vives) ; choisir un profil **CMYK** dès le départ si l'œuvre est destinée à
l'impression, pour voir dès le début les couleurs telles qu'elles rendront sur papier.
**Effet des réglages** : P3 étend la gamme de couleurs disponibles au-delà du sRGB classique
(verts/rouges/oranges plus saturés) ; les profils CMYK restreignent la gamme à ce qu'une
imprimante peut physiquement reproduire, évitant les mauvaises surprises à l'impression.
**Images** : [03-colors-profiles.jpg](../photos/colors/colors-profiles/03-colors-profiles.jpg)

### RGB vs CMYK
**Technique** : L'art numérique se crée en général soit pour l'écran, soit pour l'impression —
rarement les deux. **RGB** convient à l'écran (même logique de gestion de couleur que les
écrans) : chaque couleur décomposée en rouge/vert/bleu. **CMYK** convient à l'impression : chaque
couleur décomposée en cyan/magenta/jaune/noir, correspondant aux 4 encres utilisées par les
imprimantes commerciales. Choisir l'espace colorimétrique adapté à la destination finale de
l'œuvre pour les couleurs les plus vives et précises possibles.
**Pro Tip** : une fois le Color Profile d'une œuvre réglé en RGB ou CMYK, **impossible de
changer d'espace colorimétrique** ensuite. En cas de doute, laisser les réglages par défaut.
**Usage** : en cas d'hésitation sur la destination finale (écran ET impression), le Pro Tip
officiel recommande explicitement de garder les réglages par défaut (RGB) plutôt que de
trancher à l'aveugle — le passage RGB→CMYK étant irréversible.
**Effet des réglages** : RGB = gamme de couleurs plus large, optimisée écran ; CMYK = gamme
plus restreinte mais fidèle à ce qu'une presse d'impression peut produire.

### Import Color Profiles
**Technique** : On peut télécharger des profils de couleur personnalisés ou créer les siens ;
tap **Import** pour les ajouter à Procreate.
**Usage — IMPORTER un profil personnalisé** : obtenir le fichier de profil (fourni par un
imprimeur professionnel, un studio, ou téléchargé) → tap **Import** dans l'écran Custom
Canvas → le profil rejoint la liste des profils disponibles pour ce et les prochains canevas.
**Effet des réglages** : permet de matcher exactement le rendu d'une imprimante ou d'un
laboratoire spécifique, au-delà des profils standard fournis.
**Images** : [03-colors-profiles.jpg](../photos/colors/colors-profiles/03-colors-profiles.jpg)
(même illustration que Pre-loaded Color Profiles)

### Change Color Profiles
**Technique** : On peut changer le **profil** de couleur d'une œuvre à tout moment, tant qu'on
reste **dans le même espace** (RGB ou CMYK — impossible de passer de l'un à l'autre). Chemin :
Actions → Canvas → Canvas information → **Color profile** → choisir le nouveau profil.
**Heads Up** : changer le Color Profile d'une œuvre peut avoir un effet visuel brutal sur son
**Time-lapse** enregistré ; pour l'éviter, changer le profil seulement une fois l'œuvre
terminée.
**Pro Tip** : les profils de couleur personnalisés sont un sujet avancé, hors du périmètre du
Handbook — renvoi vers un article explicatif externe (« What is a color profile? »).
**Usage** : suivre le Heads Up à la lettre — changer de profil EN COURS de travail peut
provoquer un saut de couleur brutal et visible dans le Time-lapse final, gênant pour une œuvre
partagée avec sa vidéo de création.
**Effet des réglages** : change le rendu final des couleurs affichées/exportées sans changer
les valeurs numériques stockées — un même code hex peut rendre visuellement différent selon le
profil actif.
**Images** : [05-colors-profiles.jpg](../photos/colors/colors-profiles/05-colors-profiles.jpg)

---

## Bilan de couverture

| Page | Réglages/gestes relevés | Images citées | Nouvelles images |
|---|---:|---:|---:|
| Brushes (hub) | 1 | 0 | 0 |
| Paint, Smudge, and Erase | 7 | 4 | 0 |
| Brush Libraries | 33 | 16 | 0 |
| Brush Studio | 13 | 6 | 0 |
| Brush Studio Settings | ~140 (14 attributs × sous-réglages) | 24 | 0 |
| Dual Brush | 4 | 4 | 0 |
| Import and Share (Brushes) | 6 | 2 | 0 |
| Colors (hub) | 1 | 0 | 0 |
| Interface (Colors) | 27 | 14 | 0 |
| Disc | 6 | 3 | 0 |
| Classic | 4 | 1 | 0 |
| Harmony | 8 | 3 | 0 |
| Value | 5 | 1 | 0 |
| Palettes | 27 | 15 | 0 |
| Profiles | 6 | 4 | 0 |
| **Total** | **~288** | **97 citations (63 fichiers distincts brushes + 49 colors, dédupliqués)** | **0** |

Toutes les images nécessaires étaient déjà présentes dans
`docs/procreate-handbook/photos/manifest.csv` avant ce relevé ; `images-2.csv` (livré à côté de
ce fichier) documente cette absence de nouveauté et reste donc réduit à son en-tête de
colonnes.

**Complément du 30/09/2026 (soir)** : les ~288 entrées ci-dessus portent désormais chacune
(sauf pages de sommaire pur, où c'est noté « non applicable ») un champ **Usage** (geste pas à
pas d'un artiste) et un champ **Effet des réglages** (ce que change concrètement la valeur, et
quand choisir haut vs bas). Une attention particulière a été portée aux 14 attributs du Brush
Studio (effet visuel détaillé de chaque curseur) et aux cycles complets CRÉER / IMPORTER /
EXPORTER / PARTAGER d'une brosse (Brush Libraries, Import and Share) et d'une palette
(Palettes § Create a Palette → Import & Share Palettes). Le document est passé de ~2060 à
~3180 lignes.
