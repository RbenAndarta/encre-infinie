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
**Images** : [03-paint-smudge-erase.jpg](../photos/brushes/paint-smudge-erase/03-paint-smudge-erase.jpg) ;
[04-paint-smudge-erase.png](../photos/brushes/paint-smudge-erase/04-paint-smudge-erase.png)
(pictogramme main tenant l'Apple Pencil, réutilisé depuis la section Interface & Gestures).

---

## Brush Libraries — https://help.procreate.com/procreate/handbook/brushes/brush-library

### Interface (vue d'ensemble)
**Technique** : « Organized into themed categories, Procreate's brush libraries offer various
brushes for different artistic workflows. »
**Visuel** : non illustré spécifiquement sur cette page (description générale).
**Images** : aucune.

### Access your Brushes (accéder à ses brosses)
**Technique** : Un double-tap sur Paint, Smudge ou Erase ouvre la bibliothèque de brosses.
L'écran se divise en deux panneaux : les **sets de brosses** à gauche, les **brosses du set
actif** à droite.
**Visuel** : panneau à deux colonnes, gauche = liste des sets (catégories), droite = grille des
brosses du set sélectionné.
**Images** : [01-brush-library.jpg](../photos/brushes/brush-library/01-brush-library.jpg)

### Brush sets (sets de brosses)
**Technique** : Le panneau gauche liste les sets par défaut, triés par médium et par style. On
fait défiler la liste et on tape un set pour afficher son contenu à droite. Le set sélectionné
voit son icône **s'allumer en bleu**.
**Visuel** : liste verticale scrollable, icône par set, surbrillance bleue sur sélection.
**Images** : aucune capture propre (couverte par 01).

### Brushes (liste des brosses d'un set)
**Technique** : Le panneau droit liste toutes les brosses du set sélectionné : nom de la brosse
+ aperçu du trait qu'elle produit. On fait défiler, on tape pour sélectionner, puis on
dessine sur le canevas.
**Visuel** : grille/liste avec vignette de trait par brosse.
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
**Images** : aucune capture propre sur cette sous-section.

### Access your Brush Libraries (changer de bibliothèque)
**Technique** : Deux méthodes pour revenir à la vue d'ensemble des bibliothèques : (1) pincer
vers l'intérieur (pinch-in, deux doigts) sur la vue Brushes ; (2) taper le titre de la
bibliothèque courante puis choisir « Back to libraries ». Une fois qu'on sélectionne une
bibliothèque, elle devient la bibliothèque courante pour Paint/Smudge/Erase **et** pour les
filtres Pencil des Adjustments.
**Visuel** : geste de pincement à deux doigts (pictogramme main « Pinch-Open ») ; titre cliquable
en tête de la vue Brushes avec option « Back to libraries ».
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
**Images** : [06-brush-library.png](../photos/brushes/brush-library/06-brush-library.png)
(dossiers de bibliothèques) ; [07-brush-library.jpg](../photos/brushes/brush-library/07-brush-library.jpg)
(dossiers de sets et fichiers `.brush`).

### How the Brushes system interacts with the Files app (synchronisation bidirectionnelle)
**Technique** : Toute modification faite côté Procreate se répercute dans Files, et
vice-versa, **après un court délai**. En iCloud Drive, ce délai peut être plus long (attendre
la synchronisation).
**Visuel** : non illustré (texte + renvoi à une vidéo de démonstration).
**Images** : vidéo de démonstration intégrée (non capturée).

### Creating and Importing Brush Libraries (créer/importer une bibliothèque)
**Technique** : Le bouton en haut à droite de la vue bibliothèques ouvre un menu contextuel
avec : **Create a new brush library** (dans la zone de stockage actuellement sélectionnée,
iCloud ou On My iPad) et **Import from Files** (une bibliothèque entière `.brushlibrary`,
stockée ensuite dans la zone active).
**Visuel** : bouton contextuel en haut à droite de la vue d'ensemble des bibliothèques.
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
**Images** : aucune capture propre.

### Brush Library Basics (créer, gérer, organiser)
**Technique** : Sous-section pratique regroupant : créer une brosse/un set, importer, éditer,
organiser (drag & drop), renommer, dupliquer, personnaliser l'icône, partager, déplacer entre
bibliothèques, supprimer, réinitialiser, importer.
**Visuel** : bouton contextuel en haut à droite (identique aux sections précédentes).
**Images** : [14-brush-library.jpg](../photos/brushes/brush-library/14-brush-library.jpg)

#### Create new brush
**Technique** : Tap → entre immédiatement dans le Brush Studio pour construire la brosse.

#### Create new set
**Technique** : Tap → invite le clavier iPadOS pour nommer le nouveau set ; **Apply** pour
confirmer, **Cancel** pour annuler.

#### Import from Files
**Technique** : Importe un `.brush` (brosse unique), `.brushset` (set) ou `.brushlibrary`
(bibliothèque entière) depuis l'app Fichiers.

#### Edit a Brush
**Technique** : Tap pour sélectionner une brosse existante, tap à nouveau pour ouvrir le Brush
Studio et la modifier (renvoi vers Brush Studio Settings).

#### Organize Your Brushes and Brush Sets
**Technique** : Dupliquer une brosse : swipe gauche puis **Duplicate**. Dupliquer un set :
double-tap le set puis **Duplicate** — la copie apparaît sous l'original.
**Heads Up** : un numéro est ajouté au nom pour garantir l'unicité dans le système de fichiers.
**Images** : [15-brush-library.jpg](../photos/brushes/brush-library/15-brush-library.jpg)

#### Rename a Brush or Brush Set
**Technique** : Renommer une brosse : tap-maintenu puis **Rename**. Depuis la version 5.4, ce
n'est plus possible depuis « About this Brush » dans le Brush Studio — uniquement depuis la
vue Brushes principale ou l'app Files. Renommer un set : double-tap (ou tap-maintenu) puis
**Rename** ; on peut aussi y accéder à **Share** (export) et choisir une icône depuis la
bibliothèque d'icônes.
**Astuce officielle** : renommage possible aussi directement depuis l'app Files.

#### Duplicate a Brush or Brush Set
**Technique** : Swipe gauche puis **Duplicate**, ou tap-maintenu puis **Duplicate** dans le
menu.

#### Customize Icon (Brush Set only)
**Technique** : Tap-maintenu sur un set puis **Customize icon** : choix parmi des icônes
prédéfinies fournies par Procreate.
**Astuce officielle** : si aucune icône n'est assignée, Procreate utilise automatiquement le
premier **emoji** présent dans le nom du set comme icône.

#### Share a Brush or Brush Set
**Technique** : Partager une brosse individuelle : swipe gauche sur sa vignette puis
**Share** → empaquetage en fichier `.brush`. Partager un set : double-tap puis **Share** →
choix d'une destination pour le fichier `.brushset`.
**Heads Up** : pour une sauvegarde, préférer un disque externe compatible iPad ou un service
cloud dédié ; les bibliothèques entières se partagent aussi.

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
**Images** : [17-brush-library.jpg](../photos/brushes/brush-library/17-brush-library.jpg)

#### Delete a Brush or Brush Set
**Technique** : Supprimer une brosse : swipe gauche puis **Delete** (confirmation demandée).
Supprimer un set personnalisé : double-tap puis **Delete**.
**Danger (avertissement officiel)** : suppression **permanente**, répercutée à la fois dans
Procreate et dans Files. En cas de suppression accidentelle, se rendre dans « Recently
Deleted » dans les Emplacements de l'app Files pour tenter une récupération.

#### Reset a Brush
**Technique** : Entrer dans le Brush Studio (double-tap la brosse), aller sur **About this
Brush** dans le menu de gauche, taper **Reset Brush** et confirmer — renvoie la brosse à un
état antérieur (voir Brush Studio Settings § About this Brush pour les « points de
réinitialisation »).

#### Import (bibliothèque)
**Technique** : Bouton contextuel en haut à droite → **Import from Files** pour un `.brush`,
`.brushset` ou `.brushlibrary`. Un set importé apparaît en tête de la bibliothèque courante ; un
fichier `.brush` isolé importé depuis l'extérieur de l'app crée/rejoint un set nommé
**Imported**, placé en bas de la liste des sets (avec dossier correspondant dans Files) ; un
`.brushlibrary` importé apparaît en tête des bibliothèques.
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
**Images** : aucune.

### Interface (structure en 3 zones)
**Technique** : « The Brush Studio interface divides into three parts: Attributes, Settings,
and Drawing Pad. » Taper un attribut dans le menu de gauche affiche ses réglages ; le résultat
se met à jour **en direct** dans le Drawing Pad.
**Visuel** : 3 colonnes/zones : liste des 14 **Attributes** à gauche, panneau de **Settings**
au centre, **Drawing Pad** (zone d'essai) à droite/en aperçu.
**Images** : [01-brush-studio.jpg](../photos/brushes/brush-studio/01-brush-studio.jpg)

### Attributes (menu des 14 attributs)
**Technique** : Chacun des 14 aspects d'une brosse est réglable via une large gamme de
paramètres : Shape et Grain (forme et texture), Stroke Path (comportement du tracé), Rendering
(rendu final), Dynamics (réaction à la vitesse, jitter), Color Dynamics (variation de couleur
via l'Apple Pencil), Wet Mix (déplacement du pigment), Apple Pencil (comportement du stylet),
Properties (limites), About this Brush (signature).
**Visuel** : menu vertical à gauche du Brush Studio, un intitulé par attribut.
**Images** : aucune capture propre (couvert par 01).

### Settings (panneau de réglages par attribut)
**Technique** : Sélectionner un attribut dans le menu de gauche affiche un panneau de réglages
dédié — curseurs, bascules et autres contrôles simples ; le contenu diffère pour chaque
attribut (détaillé dans Brush Studio Settings).
**Images** : aucune capture propre.

### Sliders: Numerical Adjustments (ajustement numérique des curseurs)
**Technique** : Chaque curseur du Brush Studio peut être ajusté numériquement pour plus de
précision : taper la valeur numérique du curseur ouvre le panneau de réglages avancés, où l'on
peut saisir la valeur exacte au clavier numérique, ou l'écrire à la main via **Scribble** avec
l'Apple Pencil.
**Images** : aucune capture propre sur cette sous-section (couvert par « Numeric » ci-dessous).

### Sliders: Tilt, Pressure, and barrel roll Adjustments
**Technique** : Le même panneau de réglages avancés (ouvert en tapant la valeur numérique)
permet, si le réglage le supporte, de rattacher **Tilt** (inclinaison), **Pressure**
(pression) et/ou **barrel roll** au curseur, indépendamment les uns des autres — pour lier un
comportement de brosse à l'entrée physique de l'Apple Pencil.
**Images** : aucune capture propre.

### Drawing Pad (zone d'essai)
**Technique** : Fenêtre d'aperçu intégrée au Brush Studio pour tester la brosse sans quitter
l'interface de réglage (« comme un carnet pour tester la couleur d'un marqueur »). Les traits
tracés dedans se mettent à jour en direct à chaque changement de réglage. Pour l'effacer :
gratter avec **3 doigts**, ou utiliser le bouton dans les réglages du Drawing Pad.
**Images** : aucune capture propre.

### Drawing Pad Settings (réglages du carnet d'essai)
**Technique** : Icône « carré + crayon » en haut à gauche du Drawing Pad → ouvre un panneau
avec : **Clear Drawing Pad** (effacer), **Reset all Brush Settings** (réinitialiser — s'applique
uniquement à la brosse courante), réglage de la **Preview Size** (taille du trait d'essai), et
choix parmi **8 cercles de couleur** pour la couleur d'aperçu.
**Visuel** : icône carré-et-crayon en coin supérieur gauche du Drawing Pad ; 8 pastilles de
couleur sélectionnables.
**Images** : aucune capture propre.

### Advanced Brush Settings (panneau de réglages avancés — vue d'ensemble)
**Technique** : « Most settings within Brush Studio contain a numerical value field that also
doubles as a button to reveal the advanced brush settings panel. » Ce panneau peut contenir
jusqu'à **4 sous-réglages** : **Numeric**, **Pressure**, **Tilt** et **barrel roll**. Le pavé
numérique est toujours présent ; Pressure/Tilt/barrel roll n'apparaissent que sur les réglages
qui les supportent.
**Images** : aucune capture propre (couvert par les 4 sous-sections suivantes).

#### Numeric
**Technique** : Saisie précise d'une valeur, via un pavé de type calculatrice, plus précis que
le glissement du curseur.
**Images** : [02-brush-studio.png](../photos/brushes/brush-studio/02-brush-studio.png)

#### Pressure
**Technique** : Assigne une **courbe de pression** au réglage concerné. Interface : graphe
**4×4**, désactivé (toggle off) par défaut. Une fois activé, la courbe par défaut est une
diagonale à 2 points ; on tape/glisse sur la ligne bleue pour ajouter des points (jusqu'à 4
points supplémentaires) et modifier la forme de la courbe.
**Visuel** : graphe carré avec ligne bleue diagonale modifiable par ajout de points.
**Images** : [04-brush-studio.png](../photos/brushes/brush-studio/04-brush-studio.png)

#### Tilt
**Technique** : Assigne un **angle d'inclinaison** de déclenchement au réglage concerné.
Interface : une ligne coupant un quart de cercle, représentant l'angle de tilt du crayon ;
désactivé par défaut. Une fois activé, angle par défaut **9°**, réglable de **0° à 90°** en
glissant le point bleu.
**Images** : [05-brush-studio.png](../photos/brushes/brush-studio/05-brush-studio.png)

#### Barrel Roll
**Technique** : Assigne le **barrel roll** (rotation du stylet, Apple Pencil Pro uniquement)
au réglage concerné. Interface : une bascule **Relative to stroke**, activée par défaut. Avec
« Relative to stroke » activé, la forme du trait démarre toujours dans la même position ;
désactivé, on contrôle la rotation initiale avant de commencer à dessiner (prévisualisable via
**Hover**). Selon le réglage, une seconde bascule active/désactive le barrel roll lui-même
(désactivée par défaut).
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
**Images** : [01-brush-studio-settings.png](../photos/brushes/brush-studio-settings/01-brush-studio-settings.png)

#### Stroke Properties (regroupement)
**Technique** : « Adjust the behavior of your stroke by changing spacing, smoothing, jitter,
and how quickly a stroke fades away. »

#### Spacing
**Technique** : Règle combien de fois la forme de la brosse se « tamponne » le long du chemin.
Un espacement élevé fait apparaître la brosse comme une série de tampons individuels séparés
par des vides ; réduit à zéro, les tampons fusionnent en un trait fluide continu.
**Visuel** : curseur pourcentage.

#### Spacing Jitter
**Technique** : Ajoute une variabilité aléatoire à la valeur d'espacement, rendant l'espace
entre tampons plus grand et plus « aléatoire » à valeur élevée. Interagit fortement avec
Jitter Lateral et Jitter Linear ; peut être lié à la pression de l'Apple Pencil.
**Heads Up** : même avec Spacing à 0 %, un Spacing Jitter élevé produit quand même des
variations visibles, car il existe un espacement minimum plancher.

#### Jitter Lateral
**Technique** : Contrôle le décalage des tampons **perpendiculairement** au trait. Exemple :
un trait tracé de gauche à droite verra ses tampons pousser verticalement (haut/bas) le long
du chemin si la valeur est élevée.

#### Jitter Linear
**Technique** : Décale les tampons mais **dans la même direction** que le trait. À valeur
élevée, même un trait court produit des tampons qui débordent avant le début et après la fin
du geste.
**Pro Tip** : Jitter Lateral et Jitter Linear peuvent tous deux être liés à la pression, au
tilt de l'Apple Pencil, et en plus au barrel roll avec l'Apple Pencil Pro (taper la valeur
numérique pour activer ces liaisons).

#### Fall Off
**Technique** : Démarre le trait à pleine opacité puis le fait s'estomper progressivement à
mesure qu'il avance. À zéro, aucun fondu ; poussé au maximum, le trait s'évanouit rapidement
jusqu'à l'invisibilité.

### Attribute: Stabilization (Stabilisation)
**Technique** : « Stabilization smooths out strokes as you draw them. This makes hand drawn
lines straighter than they would naturally be. » Peut s'appliquer **globalement** (tous les
pinceaux) ou **par brosse** ; les réglages globaux se trouvent dans Accessibility, section
Interface and Gestures du manuel.
**Images** : [02-brush-studio-settings.png](../photos/brushes/brush-studio-settings/02-brush-studio-settings.png)

#### StreamLine (regroupement)
**Technique** : Aide à lisser les tremblements/secousses du trait ; particulièrement important
pour l'encrage et la calligraphie. Se pilote via deux sous-réglages : **Amount** et
**Pressure**.

#### Amount (StreamLine)
**Technique** : Curseur monté = résultat lisse et régulier ; curseur baissé/coupé = tracé plus
naturel, moins lissé.

#### Pressure (StreamLine)
**Technique** : Curseur monté = application de la pression plus longue et plus lissée sur le
trait ; curseur baissé = la pression prend effet plus vite dès qu'on appuie.

#### Stabilization → Amount
**Technique** : La Stabilization calcule une **moyenne mobile** du tracé et l'affiche sur le
canevas ; plus la valeur est élevée, plus les tremblements sont lissés — traits
délibérément plus doux et plus droits. Dépend aussi de la **vitesse** du geste : plus on
dessine vite, plus l'effet de lissage est fort.

#### Motion Filtering → Amount
**Technique** : Version alternative de la stabilisation, avec un algorithme plus avancé :
**supprime entièrement** les extrémités du tremblement (au lieu de les moyenner/écraser comme
Stabilization). Résultat plus lisse et plus droit **quelle que soit la vitesse** du trait —
les secousses sont donc moins représentées, peu importe la vitesse de dessin.

#### Motion Filtering → Expression
**Technique** : N'agit que si Motion Filtering est actif. Motion Filtering seul peut rendre le
trait trop lisse/trop droit ; Expression réintroduit une part de sensation expressive dans le
tracé.
**Heads Up** : plus Motion Filtering est réglé haut, moins Expression peut avoir d'effet.

### Attribute: Taper (Effilement du trait)
**Technique** : « Adjusts your brushes thickness and opacity at the beginning and end of your
stroke. This helps give your brush a natural, tapered appearance. »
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

#### Link Tip Sizes (Pressure Taper)
**Technique** : Active la synchronisation des deux curseurs de Pressure Taper — déplacer l'un
déplace l'autre à l'identique.

#### Size (Pressure Taper)
**Technique** : Règle la sévérité de la transition épais → fin de l'effilement.

#### Opacity (Pressure Taper)
**Technique** : Règle le niveau de transparence atteint aux extrémités effilées.

#### Pressure (Pressure Taper)
**Technique** : Utilise le retour de pression de l'Apple Pencil pour un effilement plus
naturel et réactif, qui s'amincit plus vite en fin de trait.
**Tip officiel** : réglages bas = pointe très fine ; réglages hauts = pointe épaisse et
« charnue ».

#### Tip Animation
**Technique** : Bascule affichant (ou masquant) l'animation que Procreate applique à
l'effilement du trait, à la préférence de l'utilisateur.

#### Touch Taper (regroupement)
**Technique** : Ajoute un effilement en début/fin de trait pour les traits tracés **au
doigt**. Procreate ne peut pas utiliser la pression avec le doigt, rendant l'effilement basé
pression impossible ; Touch Taper l'ajoute artificiellement.

#### Touch Taper Slider / Link Tip Sizes / Size / Opacity / Tip (doigt)
**Technique** : Mêmes réglages et même logique que leurs équivalents Pressure Taper
ci-dessus, mais appliqués au tracé au doigt (pas de sous-réglage Pressure ici, puisqu'il n'y a
pas de capteur de pression au doigt).

#### Taper Properties → Classic Taper
**Technique** : Bascule qui restaure le comportement et l'apparence de l'effilement des
**anciennes versions** de Procreate (le rendu de l'effilement a été mis à jour depuis).

### Attribute: Shape (Forme du tampon)
**Technique** : « Change the shape of a brush tip by importing an image into the Shape
Source. Adjust scatter, rotation, count (frequency), width, and other properties of the
shape. » Une brosse Procreate est faite d'une **forme** (contenant) qui héberge un **grain**
(texture). Un simple tap affiche la forme comme un tampon isolé ; un glissé la transforme en
trait. Une forme lisse et circulaire donne un trait lisse et régulier ; une forme irrégulière
et tachetée donne un trait plus rugueux, dont l'épaisseur et la texture varient selon la
direction du geste.
**Images** : [04-brush-studio-settings.png](../photos/brushes/brush-studio-settings/04-brush-studio-settings.png)

#### Shape Source
**Technique** : Importe une image comme base de la forme du tampon. Tap sur le bouton **Edit**
en coin supérieur droit de l'aperçu → ouvre le **Shape Editor**.

#### Shape Editor
**Technique** : Tap **Import** pour importer une nouvelle forme depuis une photo ou un
fichier ; on peut aussi coller une image copiée, ou piocher dans la **Source Library**
(formes prédéfinies).

#### Source Library (formes)
**Technique** : Bibliothèque de formes prédéfinies (« unique shapes »), accessible depuis le
Shape Editor (Shape → Edit → Import → Source Library). Un champ de **recherche** permet de
filtrer par type (ex. « gouache » retrouve toutes les formes basées sur des marques de gouache).
Tap **Done** referme l'éditeur et permet de commencer à ajuster le comportement de la forme
importée/choisie.
**Images** : [05-brush-studio-settings.png](../photos/brushes/brush-studio-settings/05-brush-studio-settings.png)

#### Shape Behavior (regroupement)
**Technique** : Règle le comportement de la forme à **chaque tampon** le long du trait : elle
peut tourner, se randomiser, se tamponner plusieurs fois par point, ou suivre le mouvement/
barrel roll de l'Apple Pencil lorsqu'il change de direction.
**Pro Tip** : pour visualiser ces réglages, augmenter temporairement le Spacing (Stroke Path)
afin de voir les tampons individuels plutôt qu'un trait fondu ; revenir ensuite au Spacing
normal ne change pas la compréhension acquise du réglage.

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

#### Rotation (Touch properties)
**Technique** : Règle la rotation de la forme relativement à la direction du trait. À 0 %
(milieu du curseur), la direction de la forme reste statique quelle que soit la direction du
geste. À +100 % (extrême droite), la forme suit la rotation du trait. À −100 % (extrême
gauche), la forme tourne dans la direction **inverse** du trait.

#### Scatter (Shape properties)
**Technique** : Par défaut la forme se tamponne toujours dans la même direction sans tourner ;
Scatter randomise sa rotation à chaque tampon, indépendamment de la direction du trait.

#### Count
**Technique** : Fait tamponner la forme plusieurs fois à chaque point, jusqu'à **16 tampons**
par point. Effet le plus visible combiné à Scatter (chaque tampon multiple tourne alors
aléatoirement).

#### Count Jitter
**Technique** : Fait varier aléatoirement le nombre de tampons appliqués à un point, en
fonction du réglage Count. À 0 %, le nombre reste constant (égal à Count) ; à 100 %, il varie
entre 1 et le Count maximum. Exemple officiel : Count = 10 et Count Jitter = 100 % →
tamponnage aléatoire entre 1 et 10 fois ; Count Jitter = 0 % → toujours 10 tampons ; Count
Jitter = 50 % → entre 5 et 10 tampons.

#### Randomized
**Technique** : Randomise la rotation de la forme **au début de chaque trait** — rend chaque
trait différent du précédent, pour un rendu plus organique.

#### Flip X / Flip Y
**Technique** : Retourne la forme horizontalement ou verticalement, pour des effets plus
organiques et variés.

#### Brush Roundness Graph
**Technique** : Faire glisser le **nœud vert** autour du bord du cercle change la rotation de
base de la forme ; faire glisser les **nœuds bleus** écrase/comprime la forme.
**Visuel** : graphe circulaire avec un nœud vert périphérique et des nœuds bleus internes.

#### Pressure Roundness
**Technique** : Écrase la forme en fonction de la pression appliquée avec l'Apple Pencil.

#### Tilt Roundness
**Technique** : Écrase la forme en fonction de l'inclinaison (tilt) appliquée avec l'Apple
Pencil.

#### Roundness Vertical Jitter / Roundness Horizontal Jitter
**Technique** : Règle la compression aléatoire, verticale ou horizontale, du tampon de forme
le long du trait.
**Pro Tip** : les deux Roundness Jitter peuvent être contrôlés par la pression de l'Apple
Pencil (taper le champ numérique de valeur en haut à droite du curseur).

#### Shape Filtering (antialiasing de la forme)
**Technique** : Ajuste l'anticrénelage (antialiasing) — la façon dont le moteur graphique
traite les bords de la forme :
- **No Filtering** — n'adoucit pas du tout les bords ; rendu potentiellement crénelé, mais
  préserve chaque détail de la forme de base.
- **Classic Filtering** — adoucit les bords selon les réglages des versions antérieures de
  Procreate.
- **Improved Filtering** — antialiasing amélioré, utilisé dans les versions plus récentes.
**Images** : [06-brush-studio-settings.jpg](../photos/brushes/brush-studio-settings/06-brush-studio-settings.jpg)

### Attribute: Grain (Texture)
**Technique** : « Create a new grain from any image with the powerful Grain Editor. Adjust
whether the grain stays still behind your stroke or moves along with it. Also tweak scale,
depth, blend mode and more. » Le grain est la texture logée à l'intérieur de la forme ; la
forme agit comme un contenant, le grain comme un rouleau de peinture qui roule dans la forme
et se dépose sur le canevas au fil du trait.
**Images** : [07-brush-studio-settings.png](../photos/brushes/brush-studio-settings/07-brush-studio-settings.png)

#### Grain Source
**Technique** : Importe des images au choix pour servir de texture au grain. Tap **Edit** dans
Grain Source → ouvre le **Grain Editor** et l'accès à la Source Library.

#### Grain Behavior (regroupement) — Moving vs Texturized
**Technique** : Deux modes de comportement du grain à l'intérieur de la forme :
- **Moving** — le grain se déplace avec le trait, effet plus strié/flou (métaphore : le
  rouleau est verrouillé en place, la texture est traînée plutôt que roulée). Crée des
  applications proches de la peinture traditionnelle sur toile.
- **Texturized** — le grain reste une texture statique « derrière » le trait, effet net et
  précis (métaphore : le rouleau est déverrouillé, création d'un « tampon » continu sans
  traînage ni fondu). Peint la texture comme un pochoir plutôt que comme une brosse.
**Images** : [08-brush-studio-settings.png](../photos/brushes/brush-studio-settings/08-brush-studio-settings.png)

#### Movement
**Technique** : Curseur bas = plus de traînage (effet fondu/étalé) ; curseur haut = effet
« rouleau », proche du réglage Texturized.

#### Scale
**Technique** : Règle la taille de la texture de grain à l'intérieur de la forme.

#### Zoom (grain)
**Technique** : Curseur à l'extrême droite (**Cropped**) = taille de texture fixe, quelle que
soit la taille du pinceau. Curseur à l'extrême gauche (**Follow Size**) = le grain se met à
l'échelle avec la taille du pinceau. Disponible **uniquement** si le grain est en mode Moving.

#### Rotation (grain)
**Technique** : Étale l'image de grain selon les changements directionnels du trait (effet
proche de Moving). À 100 % inversé, le grain tourne dans le sens **opposé** au trait ; à 0 %,
la rotation du grain reste verrouillée en place ; **Follow Stroke** fait suivre la rotation du
trait au grain. Disponible uniquement en mode Moving.

#### Depth
**Technique** : Règle la force de la texture par rapport à la couleur de base du pinceau. Au
minimum, la texture n'apparaît pas du tout ; au maximum, elle est sombre et vive. En mode
Moving, la pression du trait influe sur l'intensité du contraste.

#### Depth Minimum
**Technique** : Fixe le niveau de contraste **minimal** de la texture, plancher au-delà duquel
le pinceau ne peut pas descendre, quelle que soit la pression appliquée. Disponible uniquement
en mode Moving ; n'a d'effet que si Depth Jitter (ou les réglages avancés de Depth) est activé.

#### Depth Jitter
**Technique** : Alterne aléatoirement entre la texture et la couleur sous-jacente du trait.
Disponible uniquement en mode Moving.

#### Offset Jitter
**Technique** : Décale l'emplacement de la texture à chaque nouveau trait, pour un effet plus
organique. Pour des brosses conçues avec un motif régulier (ex. la brosse « Grid »), désactiver
Offset Jitter conserve la cohérence du motif. Disponible uniquement en mode Moving.

#### Blend Mode (grain)
**Technique** : Contrôle comment la texture de grain se mélange avec la couleur sous-jacente du
trait ; fonctionne à la fois en mode Moving et Texturized.

#### Brightness / Contrast (grain)
**Technique** : Éclaircit ou assombrit le grain ; augmente ou diminue l'écart entre zones
claires et sombres.

#### Grain Filtering (antialiasing du grain)
**Technique** : Même principe que Shape Filtering, appliqué au grain — **No Filtering**
(bords crus, tous les détails préservés), **Classic Filtering** (adoucissement façon
versions antérieures), **Improved Filtering** (antialiasing amélioré et actuel).

#### 3D Grain Behavior → Grain follows camera
**Technique** : Détermine si le motif de grain reste statique ou suit l'angle de la caméra
sur un objet 3D. **Désactivé** : le motif se répète à l'identique quel que soit l'angle de
caméra — idéal pour de grandes zones à motif parfaitement répétitif (ex. briques d'un mur).
**Activé** : le motif se décale selon l'angle de caméra et ne se répète plus à l'identique,
peignant par-dessus les zones déjà peintes si l'objet 3D bouge — idéal pour simuler le
mouvement d'un motif sur un pli/contour de matière (tissu).

#### Grain Editor (regroupement)
**Technique** : Importe de nouvelles textures depuis des photos ou fichiers ; on peut aussi
coller une image copiée, ou piocher les textures prédéfinies de la Source Library.
**Pro Tip** : créer des brosses originales en photographiant des textures environnementales
avec l'iPad — pierre, bois, tissu, marques d'encre/peinture sont de bonnes bases.
**Images** : [09-brush-studio-settings.jpg](../photos/brushes/brush-studio-settings/09-brush-studio-settings.jpg)

#### Import (Grain Editor) — Import a Photo / Import a File / Source Library / Paste
**Technique** : Quatre façons d'importer une image comme base de texture : **Import a Photo**
(app Photos, y compris ses propres photos), **Import a File** (app Files), **Source Library**
(textures prédéfinies Procreate), **Paste** (coller une image copiée dans le presse-papiers).

#### Auto Repeat (regroupement)
**Technique** : Transforme un instantané de texture en tuile parfaitement raccordable
(« seamless tile »). Toutes les modifications sont **prévisualisées en direct**.

#### Grain Scale (Auto Repeat)
**Technique** : Règle la taille de la texture à l'intérieur de chaque tuile.

#### Rotate (Auto Repeat)
**Technique** : Règle l'angle de la texture à l'intérieur de chaque tuile.

#### Border Overlap
**Technique** : Change le chevauchement des bords entre tuiles adjacentes.

#### Mask Hardness
**Technique** : Règle la quantité de flou utilisée pour fondre les tuiles ensemble.

#### Mirror Overlap
**Technique** : Retourne (miroir) le motif au bord de chaque tuile pour qu'il se raccorde avec
les tuiles voisines et masque les jointures.

#### Pyramid Blending
**Technique** : Nouvelle forme de fusion qui recoud des motifs complexes à niveaux de détail
différents pour un grain sans couture.
**Pro Tip** : Pyramid Blending est idéal pour les textures naturelles irrégulières (bois,
pierre) ; les modes de fusion de bord plus simples fonctionnent mieux sur des motifs réguliers
à fort contraste.

#### Return to Brush Studio — Cancel / Done
**Technique** : **Cancel** quitte l'éditeur sans appliquer de changement ; **Done** ferme le
Grain Editor et permet de commencer à ajuster le comportement du grain créé.
**Pro Tip** : un double-tap à deux doigts sur la texture **inverse les tons de gris** de
l'image (zones sombres ↔ claires) ; un second double-tap annule l'inversion.

#### Source Library (grain — détail)
**Technique** : Accessible depuis le Grain Editor (Grain Source → Import → Source Library).
Offre plus de **100 textures** prédéfinies et recherchables, adaptées à la création de
pinceaux.
**Pro Tip** : la Shape Source peut aussi servir à créer des textures de grain, et
réciproquement les textures de la Source Library peuvent servir de base à des formes.

#### Search Library
**Technique** : Recherche les textures par nom (ex. « Paper » retrouve toutes les textures à
base de papier).

#### Cancel (Source Library)
**Technique** : Quitte sans sélectionner de texture.
**Images** : [10-brush-studio-settings.png](../photos/brushes/brush-studio-settings/10-brush-studio-settings.png)

### Attribute: Rendering (Rendu)
**Technique** : « Procreate offers many ways to render the brush to the screen. » Contrôle
comment les traits interagissent entre eux au rendu.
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

#### Blending (regroupement)
**Technique** : Options ajustant la façon dont les traits interagissent : dilution du pigment,
mélange des couleurs, flux de la brosse, effets de bords humides/brûlés.

#### Flow
**Technique** : Règle la quantité de couleur et de texture qui s'écoule de la brosse vers le
canevas.

#### Wet Edges
**Technique** : Adoucit et floute les bords du trait pour imiter le pigment qui saigne dans le
papier.

#### Burnt Edges
**Technique** : Crée un effet de « brûlure de couleur » sur les bords du trait quand des
traits se superposent ; assombrit aussi les zones de chevauchement de couleurs.

#### Burnt Edges Mode
**Technique** : Définit le Blend Mode appliqué à l'effet Burnt Edges — permet une variété
d'effets de superposition limités aux **bords** du trait uniquement.

#### Blend Mode (rendering)
**Technique** : Définit le Blend Mode pour **l'ensemble** du trait (pas seulement ses bords).

#### Luminance Blending
**Technique** : Les modes de fusion affectent normalement les valeurs de **couleur** du trait ;
cette bascule les fait affecter les valeurs de **luminosité** à la place.

#### Alpha Threshold
**Technique** : Une fois activé, fixe un seuil au-delà duquel chaque pixel produit par la
brosse devient **100 % opaque ou 100 % transparent**, selon l'opacité d'origine de ce pixel. Le
curseur règle ce seuil : à valeurs basses, davantage de pixels peu opaques sont traités comme
100 % opaques ; à valeurs hautes, les pixels de faible opacité sont au contraire annulés
complètement. Utile pour éviter l'antialiasing sur des brosses nécessitant des bords très nets
(ex. pixel art).

#### Classic Normal Combine mode
**Technique** : Rétablit, lorsqu'activé, la façon dont les Dual Brush se mélangeaient en mode
« Normal » dans Procreate 5.3 et versions antérieures.
**Pro Tip** : à laisser désactivé dans la plupart des cas, sauf habitude d'un Dual Brush «
Normal » issu d'une ancienne version.

### Attribute: Wet Mix (Mélange humide)
**Technique** : « Tweak how your brush interacts with color, and how the color you lay down
interacts with the canvas. » Dilue le pigment sur la brosse, charge plus ou moins de peinture
au départ, fait saigner le pigment dans d'autres couleurs ou les entraîne. Le jeu fin entre
Dilution, Attack et Charge peut se superposer aux autres réglages pour des comportements très
réalistes.
**Images** : [12-brush-studio-settings.png](../photos/brushes/brush-studio-settings/12-brush-studio-settings.png)

#### Dilution
**Technique** : Règle la quantité d'eau mélangée à la peinture sur la brosse ; augmenter la
Dilution rend la peinture plus transparente.

#### Charge
**Technique** : Règle la quantité de peinture chargée sur la brosse en début de trait. Comme
un vrai pinceau, plus le trait est long, plus la brosse dépose de peinture, jusqu'à
épuisement — la traînée de couleur devient alors moins intense. Recharger la brosse en levant
le trait puis en reposant équivaut à retremper le pinceau dans la couleur de la palette ; effet
particulièrement visible combiné à une Dilution élevée.

#### Attack
**Technique** : Règle la quantité de peinture qui adhère au canevas. Réglé haut = apparence
d'une peinture épaisse et franche, appliquée uniformément sur tout le trait.
**Astuce officielle** : taper la valeur au-dessus du curseur Attack ouvre des réglages avancés
pour lier Attack à l'azimut, au tilt et au barrel roll (barrel roll réservé à l'Apple Pencil
Pro).

#### Pull
**Technique** : Règle la force avec laquelle la brosse **tire** la peinture sur le canevas, y
compris la peinture déjà posée — bon moyen de mélanger et d'étaler les couleurs pour un effet
organique.

#### Grade
**Technique** : Règle le grain/la « chunkiness » et le contraste de la texture de la brosse.

#### Blur
**Technique** : Règle la quantité de flou que la brosse applique à la peinture sur le
canevas, et jusqu'où ce flou se propage lors du trait.

#### Blur Jitter
**Technique** : Randomise la quantité de flou appliquée à chaque tampon posé par la brosse
pendant le trait.

#### Wetness Jitter
**Technique** : Randomise la quantité d'eau mélangée à la peinture à tout moment du trait —
donne un effet plus réaliste.

### Attribute: Color Dynamics (Dynamiques de couleur)
**Technique** : « Set your brush to change color, saturation, brightness and more based on
the pressure, tilt, or color you apply to your Apple Pencil. Rotation is only available on
the Apple Pencil Pro with barrel roll. » Permet de faire varier teinte, saturation, clarté et
obscurité — individuellement ou combinées — et de basculer entre couleur primaire et
secondaire selon différents déclencheurs.
**Images** : [13-brush-studio-settings.png](../photos/brushes/brush-studio-settings/13-brush-studio-settings.png)

#### Stamp Color Jitter (regroupement)
**Technique** : Randomise la couleur **à chaque tampon individuel** dans le trait.

#### Hue (Stamp Color Jitter)
**Technique** : Chaque tampon dévie aléatoirement de la couleur choisie. Bas = déviations
mineures ; haut = jitter sur un spectre de couleurs plus large.
**Astuce officielle** : pour visualiser, augmenter le Spacing (Stroke Path) afin de voir les
tampons individuellement, et s'assurer que Saturation (ci-dessous) est aussi réglée haut.

#### Saturation (Stamp Color Jitter)
**Technique** : Chaque tampon dévie aléatoirement de la saturation choisie. Bas = déviations
mineures ; haut = jitter entre désaturation totale et saturation complète.

#### Lightness (Stamp Color Jitter)
**Technique** : Chaque tampon dévie aléatoirement vers des teintes **plus claires**.

#### Darkness (Stamp Color Jitter)
**Technique** : Inverse de Lightness — chaque tampon dévie aléatoirement vers des teintes
**plus sombres**.

#### Secondary Color (Stamp Color Jitter)
**Technique** : Chaque tampon du trait jitter aléatoirement entre la couleur Primaire choisie
et une couleur **Secondaire** réglable dans le Color Panel.

#### Stroke Color Jitter (regroupement)
**Technique** : À chaque **nouveau trait**, ces jitters modifient un attribut de couleur pour
l'ensemble du trait (et non tampon par tampon).

#### Hue / Saturation / Lightness / Darkness / Secondary Color (Stroke Color Jitter)
**Technique** : Mêmes logiques que leurs équivalents Stamp, mais appliquées à **tout le
trait** d'un coup, tirée aléatoirement à chaque nouveau trait : Hue (spectre complet possible
si réglé au maximum), Saturation (jusqu'à totalement désaturé si maximum), Lightness (jusqu'au
blanc pur si maximum), Darkness (jusqu'au noir pur si maximum), Secondary Color (nuance
aléatoire entre Primaire et Secondaire).

#### Color Pressure (regroupement)
**Technique** : « The pressure applied with your Apple Pencil determines what color you will
apply to the canvas. »
**Images** : [14-brush-studio-settings.jpg](../photos/brushes/brush-studio-settings/14-brush-studio-settings.jpg)

#### Hue / Saturation / Brightness / Secondary Color (Color Pressure)
**Technique** : La pression fait transitionner la couleur **au sein d'un même trait**. À
100 % : Hue transite sur tout le spectre de couleur de pression légère à forte ; Saturation
transite du blanc à une couleur pleinement saturée ; Brightness transite du blanc au noir ;
Secondary Color transite de la couleur Primaire à la Secondaire — le tout piloté par la
pression exercée pendant le geste.

#### Color Tilt (regroupement) — Hue / Saturation / Lightness / Secondary Color
**Technique** : Même principe que Color Pressure, mais piloté par l'**inclinaison** (tilt) de
l'Apple Pencil au lieu de la pression : Hue (change la couleur selon le tilt), Saturation
(change la vivacité perçue), Lightness (change la clarté/obscurité perçue), Secondary Color
(transition Primaire → Secondaire selon le tilt).

#### Color barrel roll (regroupement) — Hue / Saturation / Lightness / Secondary Color
**Technique** : Même principe, piloté par la **rotation** (barrel roll) de l'Apple Pencil Pro :
Hue, Saturation, Lightness et Secondary Color varient selon la rotation du stylet pendant le
trait.

### Attribute: Dynamics (Dynamiques de vitesse et de hasard)
**Technique** : « Set your brush to make dynamic changes based on how fast you make strokes.
Add unpredictability to a brush by setting your brush to jitter size and opacity at random. »
Ces réglages ne dépendent **pas** de la pression/tilt de l'Apple Pencil — utiles en particulier
pour qui dessine au doigt.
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

#### Jitter (regroupement) — Size / Opacity
**Technique** : Altère dynamiquement l'apparence du tampon de forme tout au long du trait, de
façon **aléatoire** (non liée à la vitesse). **Size** : varie aléatoirement la taille du
tampon ; **Opacity** : varie aléatoirement l'opacité du tampon.

### Attribute: Apple Pencil (Réglages fins du stylet)
**Technique** : « Make fine adjustments to how the Apple Pencil interacts with your brush. Set
pressure or tilt to affect fundamental behaviors of your brush, such as size, opacity, flow,
bleed and more. » Renvoi vers Actions → Preferences pour les réglages globaux de l'Apple
Pencil (hors brosse individuelle).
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

#### Size / Opacity / Flow / Bleed (Pressure)
**Technique** : **Size** règle l'amplitude de variation de taille de pointe selon la pression ;
**Opacity** règle la plage transparent-à-opaque selon la pression ; **Flow** règle la quantité
de peinture déposée selon la pression ; **Bleed** règle le débordement des bords selon la
pression.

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

#### Tilt Graph
**Technique** : Représentation visuelle du point de déclenchement du tilt (« trigger point ») :
un angle au-delà duquel les autres réglages de tilt s'activent brutalement. Ex. : réglé à 45°,
tous les autres réglages de tilt ne se déclenchent qu'une fois le stylet incliné à 45°. On
ajuste en tirant le **nœud bleu**.

#### Opacity / Gradation / Bleed / Size / Size Compression (Tilt)
**Technique** : **Opacity** règle l'effet du tilt sur l'opacité du trait. **Gradation** monte
pour créer un effet d'adoucissement en ombrage sur un angle (imite le crayon physique).
**Bleed** règle le débordement des bords quand le stylet est incliné (réduit le détail fin).
**Size** règle l'effet du tilt sur l'épaisseur du trait. **Size Compression** (bascule) empêche
la texture interne de la brosse de grossir avec la taille du trait.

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

#### Cursor Outline (regroupement)
**Technique** : Change le contraste et la couleur du contour du curseur de brosse : **None**
(aucun contour affiché), **Contrast** (contour en niveaux de gris, change dynamiquement de
teinte selon la couleur de fond survolée), **Active color** (affiche le curseur dans la
couleur active choisie).
**Heads Up** : nécessite que « Brush outline style » soit réglé sur **Per Brush** dans Actions
→ Prefs → Advanced cursor, sinon ces réglages sont ignorés et ne s'affichent pas.

#### Hover (regroupement)
**Technique** : Change l'opacité de l'aperçu de brosse visible à l'intérieur du contour du
curseur pendant le survol (hover). Le curseur **Estimated pressure** simule la quantité de
couleur contrôlée par pression affichée dans le contour pendant le survol : **Disabled** =
aucun pigment affiché ; **Max** = 100 % affiché ; positions intermédiaires = pourcentage de
couleur choisi.
**Images** : [17-brush-studio-settings.jpg](../photos/brushes/brush-studio-settings/17-brush-studio-settings.jpg)

#### Hover fill (regroupement) — None / Shape / All
**Technique** : Change la couleur et la texture de l'aperçu affiché dans le contour du curseur
pendant le survol : **None** (contour seul, sans couleur ni texture), **Shape** (couleur unie à
l'intérieur du contour), **All** (texture ET couleur de la brosse affichées dans le contour).

### Attribute: Properties (Propriétés diverses)
**Technique** : « Establish miscellaneous settings that establish how the brush looks in
preview form in the Brush Library. This also sets how it behaves within the Procreate
interface. »
**Images** : [18-brush-studio-settings.png](../photos/brushes/brush-studio-settings/18-brush-studio-settings.png)

#### Brush Properties (regroupement) — Use Stamp Preview / Orient to Screen / Preview Size / Smudge Pull
**Technique** : **Use Stamp Preview** (bascule) : l'aperçu de la brosse en bibliothèque
s'exprime normalement comme un trait ; activer affiche plutôt un tampon de forme unique.
**Orient to Screen** : ne s'applique que si la brosse a un « haut » et un « bas » distincts
dans son trait. Désactivé = orientation de la forme cohérente avec le canevas quelle que soit
la rotation de l'appareil ; activé = orientation cohérente avec l'orientation **actuelle de
l'écran**. **Preview Size** règle la taille du trait/tampon dans l'aperçu bibliothèque.
**Smudge Pull** règle l'intensité d'estompe quand la brosse est utilisée comme outil Smudge.

#### Brush Behavior (regroupement) — Maximum/Minimum Size, Maximum/Minimum Opacity
**Technique** : Fixe les bornes haute et basse des curseurs de taille et d'opacité de la barre
latérale de Procreate pour cette brosse spécifiquement.

### Attribute: Materials (Matériaux 3D)
**Technique** : « Use metallic and roughness to recreate real world materials and finishes
from matte to shiny as a brush for 3D painting. » Une brosse Matériau combine 3 valeurs :
**couleur** (fournie par la couleur active), **Metallic** et **Roughness** (réglés dans les
paramètres 3D Materials du Brush Studio) — indépendants mais complémentaires.
**Images** : [19-brush-studio-settings.jpg](../photos/brushes/brush-studio-settings/19-brush-studio-settings.jpg)

#### Metallic (regroupement)
**Technique** : Définit à quel point les traits de la brosse paraissent métalliques, et quel
grain textural ces traits portent.
**Images** : [20-brush-studio-settings.png](../photos/brushes/brush-studio-settings/20-brush-studio-settings.png)

#### Amount (Metallic)
**Technique** : Règle le niveau d'aspect métallique, de 0 % (non-métallique) à 100 %
(métallique). En pratique, la plupart des matériaux réels sont soit métalliques soit non — peu
sont réellement « entre les deux ».

#### Metallic Source
**Technique** : Agit comme le grain d'une brosse classique, ajoutant des qualités texturales à
la façon dont la brosse dépose son effet métallique. Toutes les sources Metallic s'importent en
**niveaux de gris** : les zones blanches laissent apparaître l'effet métallique, les zones
sombres/noires le bloquent. Tap **Edit** (paysage) ou le carré blanc (portrait) → ouvre le
**Metallic Editor** (import + édition de textures tuilables, identique au Grain Editor).

#### Import / Auto Repeat / Return to Brush Studio / Source Library (Metallic — mêmes contrôles que Grain)
**Technique** : Reprend à l'identique les contrôles du Grain Editor (Import a Photo / Import a
File / Source Library / Paste ; Auto Repeat avec Grain Scale, Rotate, Border Overlap, Mask
Hardness, Mirror Overlap, Pyramid Blending ; Cancel/Done ; astuce du double-tap à deux doigts
pour inverser les tons de gris).
**Images** : [21-brush-studio-settings.png](../photos/brushes/brush-studio-settings/21-brush-studio-settings.png)

#### Scale (Metallic)
**Technique** : Une fois une Metallic Source choisie, règle la taille à laquelle elle apparaît
dans le trait.

#### Roughness (regroupement)
**Technique** : Définit à quel point les traits paraissent glacés (glossy) ou mats (matte), et
quel grain textural ils portent.
**Images** : [22-brush-studio-settings.png](../photos/brushes/brush-studio-settings/22-brush-studio-settings.png)

#### Amount (Roughness)
**Technique** : Règle le niveau de rugosité, de 0 % (Glossy, brillant) à 100 % (Matte, mat).

#### Roughness Source / Scale (Roughness)
**Technique** : Même principe que Metallic Source (import en niveaux de gris, zones blanches
laissent passer l'effet de rugosité) ; le Roughness Editor fonctionne à l'identique du Metallic
Editor. **Scale** règle la taille d'apparition de la texture choisie dans le trait.
**Pro Tip** : le Drawing Pad permet de tester la brosse Matériau, mais pour voir le plein
effet, sélectionner un objet 3D depuis la Gallery et essayer la brosse avec la couleur voulue.

### Attribute: Preview (Aperçu de la brosse)
**Technique** : « Change the way your brush preview looks in the Brushes interface. »
L'aperçu est une démo de trait qui se déplace de gauche à droite, en **augmentant la pression**
puis en la relâchant vers la fin — tout effet lié à la pression se démontre donc dans l'aperçu.
**Images** : [23-brush-studio-settings.png](../photos/brushes/brush-studio-settings/23-brush-studio-settings.png)

#### Preview Render
**Technique** : Zone de rendu qui affiche l'aperçu de la brosse et se met à jour en direct
selon les Preview Properties.

#### Preview Properties (regroupement) — Use stamp preview / Size / Pressure Minimum / Pressure Scale / Wet Mix / Tilt Angle
**Technique** : **Use stamp preview** (bascule) affiche un tampon unique plutôt qu'un trait
dans l'interface Brushes. **Size** règle la taille globale de l'aperçu. **Pressure Minimum**
augmente le plancher de pression affiché dans l'aperçu (au maximum, pression uniforme tout du
long). **Pressure Scale** étend ou contracte la plage d'effets de pression démontrée. **Wet
Mix** active/désactive les effets Wet Mix dans l'aperçu. **Tilt Angle** règle l'angle utilisé
pour tout effet basé sur l'azimut ou le barrel roll (souvent utilisé par Shape → Input style).

### Attribute: About this Brush (Signature et point de réinitialisation)
**Technique** : « Sign your name and add your picture to your custom brushes, and create
'reset points'. » Une brosse signée embarque ces informations dans son fichier `.brush` ;
quiconque ouvre la brosse dans Procreate voit ce crédit dans « About this Brush ».
**Images** : [24-brush-studio-settings.jpg](../photos/brushes/brush-studio-settings/24-brush-studio-settings.jpg)

#### Brush Title
**Technique** : Depuis Procreate 5.4, le titre d'une brosse **ne se modifie plus** depuis le
Brush Studio — tap-maintenu sur la brosse dans le menu Brushes puis **Rename** à la place.

#### Author Picture
**Technique** : Tap pour importer une image (ouvre l'app Photos) à joindre à la brosse ; cette
image devient visible par quiconque reçoit la brosse.

#### Made by Name
**Technique** : Tap le mot grisé « Name » pour faire apparaître le clavier et saisir son nom.

#### Date Created
**Technique** : Date et heure de création de la brosse, renseignées **automatiquement**.

#### Signature
**Technique** : Signer de son nom sur la ligne pointillée, au doigt ou à l'Apple Pencil. Icône
**(x)** pour effacer et recommencer.

#### Create New Reset Point
**Technique** : Sauvegarde un point de retour sur la brosse actuelle avant de continuer à
expérimenter — un seul point de reset actif à la fois, par brosse.

#### Reset brush
**Technique** : Supprime tous les changements et renvoie la brosse à l'état de son dernier
Reset Point ; si aucun point n'a été défini, renvoie à l'état par défaut de création/import de
la brosse.
**Pro Tip** : dupliquer une brosse avant de créer plusieurs variantes, pour que chacune ait son
propre point de réinitialisation indépendant.

---

## Dual Brush — https://help.procreate.com/procreate/handbook/brushes/dual-brush

### Combine Brushes (vue d'ensemble)
**Technique** : « Create almost limitless new brushstroke effects by combining two individual
Procreate brushes. This transformative feature uses each brush's editable shape and grain to
create a unique new brush. » Sélectionner, combiner, éditer, mélanger et découpler des Dual
Brush.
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
**Images** : [01-dual-brush.jpg](../photos/brushes/dual-brush/01-dual-brush.jpg)

### Edit (éditer les composantes d'une Dual Brush)
**Technique** : Tap la Dual Brush pour entrer dans le Brush Studio. En haut à gauche, un
aperçu montre les deux brosses composantes. On peut éditer les réglages de chaque brosse
**indépendamment** : tap sur la brosse à éditer → une **ligne bleue** apparaît à côté d'elle ;
toute modification ne s'applique qu'à la brosse sélectionnée.
**Visuel** : double aperçu en haut à gauche du Brush Studio, ligne bleue indiquant la brosse
active dans la paire.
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
**Images** : [04-dual-brush.jpg](../photos/brushes/dual-brush/04-dual-brush.jpg)

### Uncombine (découpler une Dual Brush)
**Technique** : Ramène une Dual Brush à ses deux brosses composantes séparées. Tap la Dual
Brush → Brush Studio → tap l'un des deux aperçus pour étendre le panneau → tap l'aperçu de la
**Secondary Brush** → tap **Uncombine**. La Dual Brush se sépare alors en ses deux brosses
d'origine, redevenues indépendantes.
**Images** : [06-dual-brush.jpg](../photos/brushes/dual-brush/06-dual-brush.jpg)

---

## Import and Share (Brushes) — https://help.procreate.com/procreate/handbook/brushes/brushes-share

### Import Brushes, Brush Sets and Brush Libraries (vue d'ensemble)
**Technique** : « Import Procreate (.brush, .brushset and .brushlibrary) Adobe® Photoshop®
(.abr) brushes into Procreate. » Deux méthodes d'import possibles : import in-app, ou
association de fichier.
**Images** : [01-brushes-share.jpg](../photos/brushes/brushes-share/01-brushes-share.jpg)

### In-app Import
**Technique** : Tap le bouton (icône contextuelle) en haut à droite de la bibliothèque de
brosses → **Import from Files** → naviguer jusqu'au fichier `.brush`, `.brushset` ou
`.brushlibrary` voulu → tap pour l'importer. Un `.brush` importé apparaît dans un dossier créé
spécialement, nommé **Imported**, en tête de la bibliothèque courante. Un `.brushset` importé
apparaît en tête de la bibliothèque courante. Un `.brushlibrary` importé apparaît en tête de
la vue d'ensemble des bibliothèques.
**Images** : aucune capture propre (couvert par 01).

### File Association
**Technique** : Ouvrir un fichier `.brush`, `.brushset`, `.brushlibrary` ou `.abr` reçu en
ligne ou par email déclenche automatiquement une invite d'import dans Procreate (mêmes règles
de placement que ci-dessus selon le type de fichier).
**Images** : aucune capture propre.

### Drag and Drop Brushes (vue d'ensemble)
**Technique** : « Share or import brushes in and out of Procreate using drag and drop. »
**Images** : [03-brushes-share.jpg](../photos/brushes/brushes-share/03-brushes-share.jpg)

### Export Brushes
**Technique** : Tap-maintenir une brosse pour la « ramasser », puis la glisser dans n'importe
quelle application compatible. Pour exporter **plusieurs** brosses simultanément : ramasser
une première brosse, puis tap d'autres brosses avec l'autre main pour les ajouter à la
sélection, puis glisser-déposer le tout d'un coup.
**Images** : aucune capture propre (couvert par 03).

### Import Brushes (drag & drop entrant)
**Technique** : Tap-maintenir un fichier `.brush`, `.brushset`, `.brushlibrary` ou `.abr` dans
l'app Files (ou toute autre app compatible), puis le glisser-déposer dans Procreate pour
l'importer. Import multiple possible de la même façon (ramasser un fichier, tap d'autres
fichiers pour les ajouter, puis glisser-déposer le groupe).
**Heads Up** : renvoi vers la section Brush Libraries pour l'organisation et la gestion des
brosses, sets et bibliothèques importés.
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
**Images** : aucune capture (confirmé : 0 image dans le manifeste pour `colors/colors`).

---

## Interface (Colors) — https://help.procreate.com/procreate/handbook/colors/colors-interface

### Colors Panel (le panneau lui-même)
**Technique** : « The Colors panel is where you choose, modify, and save colors. » Point
d'entrée central de toutes les fonctions couleur.
**Images** : [01-colors-interface.png](../photos/colors/colors-interface/01-colors-interface.png)

### Active Color
**Technique** : Affiche la couleur actuellement sélectionnée.

### Primary Color / Secondary Color
**Technique** : En haut à droite du Color Panel, une paire de rectangles côte à côte affiche la
couleur **primaire** (gauche) et la couleur **secondaire** (droite). La couleur secondaire
prend tout son sens combinée aux réglages de Color Dynamics des brosses (Brush Studio).

### Reticle (réticule)
**Technique** : La roue de couleur contient un réticule — un cercle transparent qu'on fait
glisser pour choisir une couleur. En le faisant glisser, un **réticule secondaire, plus petit**,
affiche **deux couleurs dans un cercle divisé** : à droite la couleur survolée actuellement, à
gauche la couleur la plus récente de l'**History** — permettant de comparer en direct le
nouveau choix avec la dernière teinte utilisée.
**Visuel** : petit cercle divisé en deux moitiés de couleur, agissant comme repère de
comparaison pendant le glissé.

### History (historique des couleurs)
**Technique** : Affiche les **10 dernières couleurs** utilisées. Vide à l'ouverture d'une
nouvelle œuvre ; chaque couleur choisie s'y ajoute, jusqu'à 10 ; au-delà, la plus ancienne est
évincée. Disponible sur les onglets Disc, Classic, Harmony et Value du Color Panel. Bouton
**Clear** pour vider l'historique.
**Pro Tip** : également accessible depuis le Color Companion, en haut des Palettes (vues
Compact ou Cards).

### Active Palette
**Technique** : La palette active s'affiche en bas du Color Panel, sur les onglets Disc,
Classic, Harmony et Value (également disponible sur l'onglet Palettes). On change la palette
active depuis l'onglet Palettes.

### Color Disc / Classic / Harmony / Value / Palettes (onglets du sélecteur)
**Technique** : À l'ouverture, le Color Panel affiche par défaut le **Color Disc**. Cinq
modes accessibles par onglets en bas du panneau : **Disc** (anneau de teinte extérieur autour
d'un disque de saturation zoomable — contrôle tactile fin), **Classic** (curseurs HSB combinés
à un sélecteur carré traditionnel), **Harmony** (suggestions de couleurs harmonieuses basées
sur la teinte choisie), **Value** (curseurs de précision + valeurs numériques/hexadécimales),
**Palettes** (accès aux jeux de nuanciers — palettes standard, importées ou personnelles ; la
palette active s'affiche en bas de chacun des autres onglets).

### Color History Toggle (bascule historique/palette, petits iPad)
**Technique** : Sur un iPad à écran plus petit, un bouton **ellipse (…)** ouvre un menu pour
basculer entre l'affichage de la palette active ou de l'Historique des couleurs.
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
**Images** : [03-colors-interface.png](../photos/colors/colors-interface/03-colors-interface.png)

### Active Color (accès rapide en barre supérieure)
**Technique** : En haut à droite de l'interface Procreate, l'Active Color affiche la couleur
courante. Tap pour ouvrir le Color Panel. Tap-maintenu bascule entre couleur courante et
précédente. On peut aussi la **faire glisser sur le canevas** pour invoquer **ColorDrop** —
remplissage rapide d'une zone par inondation de couleur.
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
**Images** : [08-colors-interface.png](../photos/colors/colors-interface/08-colors-interface.png)

### Continue Filling
**Technique** : Après un premier glisser-déposer de l'Active Color en ColorDrop, tap **Continue
filling** dans la barre supérieure puis tap le canevas pour remplir d'autres zones avec la même
Active Color, sans répéter le geste de glisser. Tap n'importe quelle icône de la barre de menu
pour désactiver Continue filling.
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

### SwatchDrop
**Technique** : Tap-maintenu-glisser une couleur de nuancier (swatch) depuis une palette vers
n'importe quelle zone du canevas ; relâcher pour remplir par inondation avec cette couleur de
nuancier. Comme ColorDrop, la couleur se répand jusqu'à rencontrer une frontière.

### SwatchDrop Threshold
**Technique** : Même logique que ColorDrop Threshold, appliquée au SwatchDrop : tap-maintenu
sur un nuancier, glisser sur la zone à remplir en maintenant appuyé jusqu'à l'apparition d'une
**ligne bleue** en haut de l'écran, puis glisser le doigt à gauche/droite pour ajuster le
seuil. Relâcher pour valider le remplissage.
**Heads Up** : mémorise le dernier seuil utilisé ; 100 % est en réalité enregistré à **97,6 %**
pour éviter le débordement.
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
**Images** : [10-colors-interface.jpg](../photos/colors/colors-interface/10-colors-interface.jpg)
(activation) ; [11-colors-interface.jpg](../photos/colors/colors-interface/11-colors-interface.jpg)
(choix de la couleur de remplacement)

### Eyedropper (pipette)
**Technique** : Échantillonne instantanément une nouvelle couleur depuis n'importe quel point
du canevas.
**Images** : [12-colors-interface.jpg](../photos/colors/colors-interface/12-colors-interface.jpg)

#### Sample Color with Touch-and-Hold
**Technique** : Tap-maintenu n'importe où sur le canevas pour invoquer la pipette. Une fois
apparue, la glisser vers l'emplacement voulu et relâcher pour sélectionner la couleur. Une
loupe affiche la **nouvelle couleur en moitié haute** et la **couleur courante en moitié
basse** ; lever le doigt valide la nouvelle couleur.

#### Sample Active Layer
**Technique** : Pendant l'invocation de la pipette, tap avec un **second doigt** sur le
canevas pour basculer entre échantillonner depuis le **calque actif** ou depuis **l'image
composite** (tous calques visibles fusionnés). Fonctionne sur les calques, masques de calque,
calques 3D et calques matériau.
**Pro Tip** : Procreate retient le dernier choix pendant la session, mais revient à
l'échantillonnage composite à chaque retour depuis la Gallery. Utile pour récupérer une
couleur exacte du calque actif avant tout effet de mélange.
**Images** : [13-colors-interface.png](../photos/colors/colors-interface/13-colors-interface.png)

#### Sample Color by Holding Modify Button
**Technique** : Maintenir le bouton **Modify** de la barre latérale ; de l'autre main, tap
n'importe où sur le canevas pour invoquer la pipette. Glisser jusqu'à l'emplacement voulu,
relâcher pour sélectionner (même loupe à deux moitiés que ci-dessus).
**Images** : [12-colors-interface.jpg](../photos/colors/colors-interface/12-colors-interface.jpg)
(même illustration que Eyedropper)

#### Sample Color by Tapping Modify Button
**Technique** : Variante à **une main** : tap le bouton Modify pour invoquer une pipette
**flottante**, qui reste en place jusqu'à ce qu'on la touche et la glisse vers la couleur
voulue.
**Images** : [14-colors-interface.jpg](../photos/colors/colors-interface/14-colors-interface.jpg)

### Eyedropper Settings
**Technique** : Réglages fins des raccourcis tactile/Apple Pencil pour intégrer la pipette au
flux de travail — Actions → Prefs → Gesture Controls → Eyedropper.
**Images** : [15-colors-interface.jpg](../photos/colors/colors-interface/15-colors-interface.jpg)

---

## Disc — https://help.procreate.com/procreate/handbook/colors/colors-disc

### Choose a Color (Color Disc)
**Technique** : L'Active Color (côté droit du menu supérieur) ouvre le Color Panel, qui
affiche par défaut le **Color Disc** : un anneau de **Hue** (teinte) extérieur entourant un
disque de **Saturation** intérieur. Déplacer les réticules pour choisir la couleur ; tap en
dehors du Color Panel pour le refermer.
**Images** : [01-colors-disc.jpg](../photos/colors/colors-disc/01-colors-disc.jpg)

### Hue Ring
**Technique** : Contient un réticule qui, déplacé le long de l'anneau, change la teinte de base
de la couleur.

### Saturation Disc
**Technique** : Contient un réticule dont le déplacement contrôle la clarté/obscurité/
saturation de la couleur : gauche → droite = moins → plus saturé ; bas → haut = moins → plus
lumineux (brillant).

### Primary and Secondary Colors (Disc)
**Technique** : Les rectangles en haut à droite du Color Disc affichent les couleurs primaire
et secondaire — importantes en combinaison avec les brosses utilisant Color Dynamics.

### Fine Color Control (contrôle fin)
**Technique** : Une fois une teinte choisie, utiliser le disque de saturation **zoomable** pour
une plage de choix de couleur plus large et plus précise.
**Images** : [01-colors-disc.jpg](../photos/colors/colors-disc/01-colors-disc.jpg)
(même illustration que « Choose a Color »)

### Zooming the Saturation Disc
**Technique** : Pincer (pinch) le disque de saturation pour l'agrandir à sa taille maximale.
Une fois agrandi, il fonctionne exactement comme d'habitude, avec simplement plus de contrôle
sur les ajustements fins. Le disque revient automatiquement à sa taille par défaut dès qu'on
quitte le Color Panel.
**Images** : [03-colors-disc.jpg](../photos/colors/colors-disc/03-colors-disc.jpg)

### Snapping the Saturation Disc (aimantation aux valeurs pures)
**Technique** : Double-tap n'importe où sur le disque de saturation pour aimanter à la valeur
« parfaite » la plus proche de la sélection courante — par exemple blanc pur, noir pur, gris
moyen, demi-saturation, saturation complète.
**Pro Tip** : le double-tap est un raccourci rapide vers des tons purs très utilisés, sans
avoir à zoomer ni saisir de valeurs numériques précises.

---

## Classic — https://help.procreate.com/procreate/handbook/colors/colors-classic

### Choose a Color (Classic)
**Technique** : Tap l'Active Color pour ouvrir le Color Panel, puis tap l'onglet **Classic** en
bas de la popover. Procreate retient cette préférence pour les prochaines ouvertures.
**Images** : [01-colors-classic.jpg](../photos/colors/colors-classic/01-colors-classic.jpg)

### Classic Color (champ carré + réticule)
**Technique** : Interface familière aux vétérans du dessin numérique. On ajuste saturation et
luminosité en déplaçant le réticule dans le champ de couleur rectangulaire ; pour changer la
teinte, on utilise le premier des curseurs situés en dessous.

### Hue / Saturation / Brightness Sliders
**Technique** : Trois curseurs HSB : le premier règle la **teinte** (Hue), le deuxième la
**saturation**, le troisième la **luminosité** (Brightness).

### Finishing Up (Classic)
**Technique** : Les rectangles en haut à droite au-dessus du Color Disc affichent les couleurs
primaire et secondaire. Une fois satisfait, tap en dehors du Color Panel pour le refermer.

---

## Harmony — https://help.procreate.com/procreate/handbook/colors/colors-harmony

### Choose a Color Scheme (Harmony)
**Technique** : Tap l'Active Color pour ouvrir le Color Panel, puis tap l'onglet **Harmony**.
Procreate retient cette préférence.
**Images** : [01-colors-harmony.jpg](../photos/colors/colors-harmony/01-colors-harmony.jpg)

### Hue / Saturation Disc (roue combinée)
**Technique** : L'interface Harmony combine teinte et saturation en une seule roue de couleur.
Les couleurs au bord de la roue sont à saturation maximale ; elles se désaturent en se
rapprochant du centre.

### Brightness Slider (Harmony)
**Technique** : Règle la luminosité en glissant le curseur noir-et-blanc situé sous la roue.

### Reticles (réticules multiples)
**Technique** : La roue contient un réticule **principal**, glissable pour choisir une
couleur, ainsi qu'un ou plusieurs **réticules secondaires** dont le nombre dépend du mode
Harmony actif. Les réticules secondaires se repositionnent automatiquement selon où l'on
déplace le réticule principal, pour afficher les couleurs harmonieuses correspondant au mode
choisi.
**Images** : [02-colors-harmony.jpg](../photos/colors/colors-harmony/02-colors-harmony.jpg)

### Modes (sélecteur de mode Harmony)
**Technique** : Cinq modes de schéma de couleur harmonique, basés sur la théorie classique des
couleurs. En haut à gauche de l'interface Harmony, le mode actif s'affiche (par défaut
**Complementary**) ; tap dessus pour dérouler la liste complète des 5 modes.
**Images** : [04-colors-harmony.jpg](../photos/colors/colors-harmony/04-colors-harmony.jpg)

#### Complementary
**Technique** : 2 réticules choisissent des couleurs à des positions **opposées** sur la roue.
Étant exactement opposées, les complémentaires se font mutuellement paraître plus vives ; l'une
est toujours froide, l'autre toujours chaude. Ensemble elles créent le contraste maximal
possible sur la roue ; elles peuvent aussi se mélanger pour créer des teintes neutres
efficaces, ou fondre ensemble pour des ombres.

#### Split Complementary
**Technique** : 3 réticules en **triangle serré**. Une couleur de base + deux couleurs
secondaires placées symétriquement sur la roue (les 3 réticules forment un triangle étroit) —
combinaison d'un chaud et deux froids (ou l'inverse). Contrairement à la complémentaire simple,
ce schéma est souvent plus équilibré et reposant pour l'œil. En général, la couleur à la
« pointe aiguë » du triangle est la teinte principale ; les deux secondaires servent de
touches et d'accents.

#### Analogous
**Technique** : 3 réticules choisissent des couleurs **voisines** dans une même zone de la
roue. Une couleur de base + deux secondaires (comme Split Complementary), base utilisée comme
teinte principale, secondaires en touches/accents. Les trois teintes étant très rapprochées, le
résultat est uniformément chaud ou froid — un schéma élégant et clair, sans tension dans la
palette.

#### Triadic
**Technique** : 3 réticules en triangle **équilatéral** — distance égale entre les trois
couleurs. Résultat : un trio de couleurs également dominantes, vibrant et percutant, à équilibrer
avec soin dans l'œuvre.

#### Tetradic
**Technique** : 4 réticules en **formation carrée**, couleurs prises à des coins opposés de la
roue. Comme le Triadic, distance égale entre toutes les couleurs → aucune dominance claire.
Résultat vibrant et coloré, potentiellement agressif en combinaison — nécessite une approche
planifiée et sensible.

### Selecting Colors (Harmony)
**Technique** : Tap n'importe quel réticule pour sélectionner sa couleur et peindre
immédiatement avec ; on peut aussi glisser-déposer, une par une, les couleurs suggérées par
Harmony dans une palette pour construire un jeu de couleurs harmonieux.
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

### Red / Green / Blue (Value)
**Technique** : Le mélange de rouge, vert et bleu crée chaque couleur numérique. Les curseurs
RGB vont de **0** (absence de couleur) à **255** (quantité maximale) — soit plus de **16
millions** de teintes uniques possibles par combinaison. Saisie numérique manuelle ou Scribble
également disponibles ; les curseurs s'ajustent en conséquence.
**Pro Tip** : les trois curseurs à 0 donnent le noir pur ; à 255 chacun, le blanc pur ; deux à 0
et un à 255 donnent rouge, vert ou bleu purs ; par exemple rouge et bleu à 255 avec vert à 0
donne du violet — une bonne façon d'expérimenter le mélange numérique de couleurs.

### Hexadecimal (Value)
**Technique** : Code à six caractères, autre façon d'exprimer une couleur RGB — idéal pour
faire correspondre et enregistrer des couleurs destinées au web ou à la programmation. Saisir
le code dans le champ **Hexadecimal** ajuste automatiquement les curseurs au-dessus ; à
l'inverse, ajuster via RGB ou HSB met à jour le code hexadécimal affiché. Tap-maintenu sur le
champ pour **Copy** ou **Paste** une valeur hex.
**Pro Tip** : envoyer un code hexadécimal est un moyen simple et précis de partager une teinte
exacte avec quelqu'un d'autre.

### Finishing Up (Value)
**Technique** : Les rectangles en haut à droite au-dessus du panneau Value affichent primaire
et secondaire. Tap en dehors du Color Panel pour le refermer.

---

## Palettes — https://help.procreate.com/procreate/handbook/colors/colors-palettes

### Swatches (nuanciers)
**Technique** : Représentent chacun une couleur enregistrée individuellement ; ce sont les
carrés colorés d'une palette. Tap un nuancier pour en faire la couleur courante. La palette
active courante s'affiche en bas de chaque onglet du Color Panel.
**Images** : [01-colors-palettes.jpg](../photos/colors/colors-palettes/01-colors-palettes.jpg)

### Compact and Card Palettes (deux vues)
**Technique** : Deux façons d'afficher les Palettes : **Compact** et **Cards**, basculables via
les onglets correspondants en haut du panneau Swatches.

#### Compact
**Technique** : Vue par défaut, petites vignettes carrées — permet d'afficher davantage de
palettes et de nuanciers à l'écran simultanément. **10 nuanciers par ligne de palette**. Chaque
carré représente exactement la couleur du nuancier. Le nom de la palette figure à gauche
au-dessus d'elle ; une **coche dans un cercle bleu** à côté du nom indique la palette
**active** ; tap n'importe quel nuancier d'une autre palette pour l'activer à la place.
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
**Images** : [04-colors-palettes.jpg](../photos/colors/colors-palettes/04-colors-palettes.jpg)

### Create a Swatch
**Technique** : Tap un espace vide de la palette par défaut, en bas du Color Panel, pour
enregistrer la couleur courante comme nouveau nuancier. S'il n'y a plus d'espace vide, on peut
**remplacer** un nuancier existant : tap-maintenu dessus puis **Set**. On peut aussi créer sa
propre palette depuis zéro pour plus d'espace (voir Créer une Palette ci-dessous).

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

### Create a Palette
**Technique** : Ouvrir le Color Panel → onglet **Palettes** → icône **+** en haut à droite →
crée une nouvelle palette, initialement vide, nommée **Untitled** par défaut (tap le nom pour
le renommer au clavier). La nouvelle palette devient automatiquement la **palette active**,
donc visible sur tous les onglets du Color Panel.
**Images** : [07-colors-palettes.jpg](../photos/colors/colors-palettes/07-colors-palettes.jpg)

### Set a Palette as Active
**Technique** : La palette active s'affiche sur tous les onglets du Color Panel. Pour changer
de palette active depuis l'onglet Palettes : tap les **trois points** à droite du nom de la
palette voulue → **Set as active**.
**Pro Tip** : pour travailler avec plusieurs palettes à la fois (plutôt qu'une seule active),
l'onglet Palettes est l'endroit adapté.
**Images** : [08-colors-palettes.jpg](../photos/colors/colors-palettes/08-colors-palettes.jpg)

### Share a Palette (renvoi)
**Technique** : Deux méthodes : glisser-déposer, ou partage direct depuis l'onglet Palettes
(détail plus bas, § Import & Share Palettes).

### Duplicate a Palette
**Technique** : Onglet Palettes → trois points à droite du nom → **Duplicate** ; la copie
apparaît en bas de la liste des palettes.
**Images** : [10-colors-palettes.jpg](../photos/colors/colors-palettes/10-colors-palettes.jpg)

### Reorder Palettes
**Technique** : Chaque palette a un titre en haut à gauche ; tap-maintenu sur le titre, glisser
vers une nouvelle position dans la liste, puis relâcher.
**Images** : [11-colors-palettes.jpg](../photos/colors/colors-palettes/11-colors-palettes.jpg)

### Delete Palettes
**Technique** : Onglet Palettes → trois points à droite du nom → **Delete** → confirmer.
**Danger (avertissement implicite du texte)** : une fois supprimée, une palette **ne peut pas
être restaurée**.
**Images** : [12-colors-palettes.jpg](../photos/colors/colors-palettes/12-colors-palettes.jpg)

### Palette Capture (vue d'ensemble)
**Technique** : Capturer des nuanciers depuis un fichier, une photo, ou en direct depuis la
caméra de l'iPad, pour créer des palettes personnalisées.

### Palette Capture from Camera
**Technique** : Color Panel → onglet Palettes → icône **+** en haut à droite → **New from
Camera**. Affiche le flux caméra en direct, plus une **grille de nuanciers** au centre de
l'écran. À droite de la grille : 3 boutons — **Cancel**, **Shutter** (obturateur), et une
bascule **Visual / Indexed** qui change la façon dont Procreate construit la palette à partir
de l'image captée.

#### Visual mode
**Technique** : Construit la palette uniquement à partir de ce que la caméra capte **juste
devant la zone de la palette** — selon le contraste du sujet, peut produire une gamme de
couleurs assez subtile.
**Images** : [13-colors-palettes.jpg](../photos/colors/colors-palettes/13-colors-palettes.jpg)

#### Indexed mode
**Technique** : Construit la palette à partir de l'information visuelle captée sur **tout
l'écran** — capture une gamme de couleurs plus large et plus contrastée.
**Technique (suite)** : Une fois satisfait, tap **Shutter** pour capturer et enregistrer les
nuanciers dans les Palettes ; titre par défaut : « Color palette » (renommable en tapant le
titre).
**Images** : [14-colors-palettes.jpg](../photos/colors/colors-palettes/14-colors-palettes.jpg)

### Palette Capture from File
**Technique** : Color Panel → Palettes → **+** → **New from File** → navigation dans l'app
Files → tap un fichier `.JPG` ou `.PNG` : Procreate crée une palette personnalisée à partir des
couleurs captées dans l'image. Titre par défaut : « Palette from image » (renommable).

### Palette Capture from Photos
**Technique** : Color Panel → Palettes → **+** → **New from Photos** → navigation dans l'app
Photos → tap une photo : Procreate crée une palette personnalisée à partir de ses couleurs.
Titre par défaut : « Palette from image » (renommable).

### Import & Share Palettes (vue d'ensemble)
**Technique** : Utiliser des palettes Adobe® ou conçues par d'autres artistes ; partager les
siennes par plusieurs méthodes d'import/export.

### Import Palettes
**Technique** : Glisser-déposer un fichier `.swatches` depuis n'importe quel emplacement
compatible directement dans l'onglet Palettes pour l'importer.
**Images** : [15-colors-palettes.jpg](../photos/colors/colors-palettes/15-colors-palettes.jpg)

### Import Adobe® color palettes
**Technique** : Procreate importe les formats **Adobe® Swatch Exchange (.ASE)** et **Adobe®
Color (.ACO)**. Color Panel → Palettes → **+** → **New from File** → navigation Files → tap un
fichier `.ASE` ou `.ACO` : Procreate importe la palette, avec pour titre son nom d'export
d'origine (ou « Untitled » si non nommée, renommable).

### Share with Drag and Drop
**Technique** : Tap-maintenir une palette pour la ramasser, puis la glisser vers un
emplacement compatible pour l'exporter en fichier `.swatches`. Export groupé possible : ramasser
une palette, tap d'autres palettes pour les ajouter à la pile, puis glisser le tout vers la
destination.
**Images** : [16-colors-palettes.jpg](../photos/colors/colors-palettes/16-colors-palettes.jpg)

### Share Palettes (partage natif iOS)
**Technique** : Onglet Palettes → trois points à droite du nom → **Share** → ouvre l'interface
de partage iOS — permet de partager la palette vers diverses apps et services cloud.
**Images** : [17-colors-palettes.jpg](../photos/colors/colors-palettes/17-colors-palettes.jpg)

---

## Profiles — https://help.procreate.com/procreate/handbook/colors/colors-profiles

### Color Profiles (vue d'ensemble)
**Technique** : Écrans et imprimantes gèrent la couleur différemment ; les Color Profiles
permettent de créer des œuvres qui rendent bien dans les deux cas.
**Images** : [01-colors-profiles.jpg](../photos/colors/colors-profiles/01-colors-profiles.jpg)

### Accessing Color Profiles
**Technique** : Accessible lors de la création d'un **Custom Canvas**. Dans la Gallery
Procreate : tap **+** en haut à droite → menu New Canvas → tap l'icône « rectangle avec + » en
haut à droite → interface Custom Canvas.

### Pre-loaded Color Profiles
**Technique** : Procreate est fourni avec des profils **RGB** et **CMYK** standard,
sélectionnables à la création d'un canevas personnalisé. Pour l'écran : **5 profils RGB** —
**Display P3** (sur appareils compatibles) ou 4 profils **sRGB** standard de l'industrie. Pour
l'impression : plusieurs profils **CMYK** standard basés sur des réglages d'imprimante courants.
**Pro Tip** : un canevas en P3 permet d'utiliser des verts, rouges et oranges
extra-saturés.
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

### Import Color Profiles
**Technique** : On peut télécharger des profils de couleur personnalisés ou créer les siens ;
tap **Import** pour les ajouter à Procreate.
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
