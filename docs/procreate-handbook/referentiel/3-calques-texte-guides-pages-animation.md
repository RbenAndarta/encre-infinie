# Référentiel Procreate — Calques, Texte, Guides, Page Assist, Animation

Relevé exhaustif du Procreate Handbook officiel (help.procreate.com), section par section,
pour préparer l'implémentation web « Encre Infinie ». Chaque page liste, dans l'ordre du
manuel, chaque fonction/réglage/geste avec sa mécanique technique exacte (contrôle, plage,
unité, valeur par défaut, interactions, cas limites) et sa présentation visuelle (emplacement,
disposition, icône, états, animations, micro-textes). Les chemins d'images sont relatifs à la
racine du dépôt (`docs/procreate-handbook/photos/...`) ; ils pointent vers le cache local
(non versionné, voir `docs/procreate-handbook/photos/manifest.csv` pour la provenance et le
hash de chaque fichier). Les 15 images propres à la section Animation (absente du relevé de
juillet) sont nouvelles et consignées dans `docs/procreate-handbook/referentiel/images-3.csv`.

Sources : pages publiques du Procreate Handbook, version courante au 30/09/2026.

---

## Layers — https://help.procreate.com/procreate/handbook/layers

Page de sommaire. Résumé officiel : « Layers let you stack image elements on top of each
other. They let you paint objects that overlap without altering work you've already done.
Plus you can move, edit, recolor and delete elements with total creative freedom. » Elle
renvoie vers 7 sous-pages : Interface, Create, Organize, Options, Blend Modes, Mask, Share
(chacune détaillée ci-dessous). Aucune image sur cette page (juste des liens de section).

---

## Interface — https://help.procreate.com/procreate/handbook/layers/layers-interface

Résumé : « Layers offer you freedom to experiment. You can work in front of or behind
existing elements of your painting. Plus, move, duplicate, edit and blend the results
without altering other layers. »

### Layers Button
**Technique** : bouton en forme de deux carrés superposés, situé dans la barre de menu en
haut à droite de l'interface Procreate (toujours visible). Tap = ouvre/ferme le panneau
Layers (toggle d'affichage, pas de sous-options).
**Visuel** : icône pictographique de deux carrés qui se chevauchent, isolée dans la barre de
menu ; pas d'état actif/inactif visible autre que l'ouverture du panneau.
**Usage** : premier réflexe de tout artiste Procreate pour vérifier l'empilement de son
œuvre : un tap ouvre le panneau, un second tap (n'importe où hors du panneau, ou re-tap sur
le bouton) le referme. Comme il ne bascule qu'un affichage, il peut être ouvert/fermé des
dizaines de fois par session sans risque.
**Effet des réglages** : pas un réglage à valeur variable — bascule binaire (panneau ouvert/
fermé), sans impact sur le contenu de l'œuvre.
**Images** : docs/procreate-handbook/photos/layers/layers-interface/01-layers-interface.png

### Create Layer (bouton +)
**Technique** : bouton « + » en haut à droite du panneau Layers. Tap = ajoute un nouveau
calque, positionné au-dessus du calque actif (détails complets en page Create).
**Visuel** : icône « + » isolée en haut à droite du panneau, toujours visible tant que le
panneau est ouvert.
**Usage** : geste le plus répété d'une session de dessin — un artiste crée un nouveau calque
avant chaque élément distinct (esquisse, ligne, couleur, ombre) pour garder la possibilité de
revenir en arrière sans toucher au reste. Piège classique : oublier de vérifier quel calque
est actif avant de taper « + » peut faire apparaître le nouveau calque au milieu d'une pile
déjà organisée plutôt qu'en haut.
**Effet des réglages** : pas de valeur réglable — chaque tap crée exactement un calque vide,
toujours au-dessus du calque actif au moment du tap.
**Images** : docs/procreate-handbook/photos/layers/layers-interface/01-layers-interface.png

### Layer Thumbnail
**Technique** : aperçu miniature du contenu de chaque calque, mis à jour en continu pendant
le dessin (rendu temps réel, pas d'action pour le déclencher).
**Visuel** : rectangle miniature à gauche de chaque ligne du panneau, proportionné au ratio du
canevas.
**Usage** : sert de repère visuel rapide pour identifier un calque sans avoir à le rendre
visible ni à le nommer — précieux sur une œuvre à dizaines de calques où faire défiler des
noms génériques (« Layer 12 », « Layer 13 ») serait plus lent que reconnaître une forme.
**Effet des réglages** : purement informatif, aucun contrôle associé ; se met à jour
automatiquement, sans réglage de fréquence ni de qualité documenté.
**Images** : docs/procreate-handbook/photos/layers/layers-interface/01-layers-interface.png

### Layers Menu
**Technique** : menu contextuel ouvert en tapant le mot « Layers » en haut du panneau ;
regroupe 6 actions en lot appliquées à l'ensemble des calques actuellement sélectionnés
(Primary + Secondary, voir page Organize) : Select All/Deselect All, Group, Merge, Share,
Duplicate, Delete.
**Visuel** : liste déroulante/menu contextuel déclenché par tap sur le libellé « Layers » en
tête de panneau ; le chevron du libellé passe en bleu quand des calques Secondary sont
sélectionnés.
**Usage** : étape intermédiaire quand on veut agir sur PLUSIEURS calques à la fois plutôt
qu'un seul — sélectionner d'abord les calques concernés (swipe droite pour chacun), puis tap
sur « Layers » pour choisir l'action groupée plutôt que de répéter l'action calque par calque.
**Effet des réglages** : pas un réglage en soi — c'est le point d'entrée vers les 6 actions
détaillées ci-dessous, chacune avec son propre effet.
**Images** : docs/procreate-handbook/photos/layers/layers-interface/02-layers-interface.png

### Select All / Deselect All
**Technique** : sélectionne ou désélectionne tous les calques du canevas en une action ; le
calque actif (Primary) courant reste sélectionné dans tous les cas.
**Visuel** : première entrée du Layers Menu.
**Usage** : utile avant une action globale (ex. Merge complet de l'œuvre, ou export en lot de
tous les calques) sans avoir à swiper chaque ligne individuellement.
**Effet des réglages** : bascule tout-ou-rien ; pas de sélection partielle possible par cette
entrée (pour une sélection partielle, swiper les calques un par un).
**Images** : docs/procreate-handbook/photos/layers/layers-interface/02-layers-interface.png

### Group (Layers Menu)
**Technique** : regroupe tous les calques actuellement sélectionnés en un Layer Group,
préservant leur ordre relatif au moment du groupement.
**Visuel** : entrée du Layers Menu.
**Usage** : premier réflexe pour ranger une œuvre qui grossit — sélectionner tous les calques
d'un même sujet (ex. « le personnage »), puis Group pour les traiter ensuite comme un seul
bloc déplaçable, transformable et repliable.
**Effet des réglages** : action instantanée sans paramètre ; l'ordre relatif des calques
groupés est préservé tel quel, aucune option de tri au moment du groupement.
**Images** : docs/procreate-handbook/photos/layers/layers-interface/02-layers-interface.png

### Merge (Layers Menu)
**Technique** : combine et aplatit tous les calques sélectionnés en un seul calque, du haut
vers le bas de la pile.
**Visuel** : entrée du Layers Menu.
**Usage** : utilisé en fin de phase de travail, quand plusieurs calques (ex. esquisse +
couleur + ombre d'un même élément) sont jugés définitifs et qu'on veut alléger la pile pour
repasser sous la limite de calques du canevas. Piège : une fois fusionnés puis retouchés, les
calques ne peuvent plus être re-séparés (seul un Undo immédiat permet de revenir en arrière).
**Effet des réglages** : aucun paramètre — fusion totale et irréversible (hors Undo immédiat)
des calques sélectionnés en un seul, dans l'ordre du haut vers le bas.
**Images** : docs/procreate-handbook/photos/layers/layers-interface/02-layers-interface.png

### Share (Layers Menu)
**Technique** : exporte les calques actuellement sélectionnés (formats détaillés en page
Share : PDF multi-pages, PNG en lot, GIF/PNG/MP4/HEVC animés).
**Visuel** : entrée du Layers Menu.
**Usage** : pratique pour exporter seulement une partie de l'œuvre (ex. juste les calques
d'un personnage) sans passer par Actions > Share qui exporte l'œuvre entière.
**Effet des réglages** : le format choisi ensuite détermine l'effet exact (voir page Share) ;
cette entrée se contente de restreindre l'export aux calques sélectionnés.
**Images** : docs/procreate-handbook/photos/layers/layers-interface/02-layers-interface.png

### Duplicate (Layers Menu)
**Technique** : crée un duplicata de chaque calque sélectionné ; chaque duplicata apparaît
directement au-dessus de son original dans la pile.
**Visuel** : entrée du Layers Menu.
**Usage** : réflexe de sécurité avant une modification risquée sur plusieurs calques à la
fois (ex. avant un Adjustment expérimental) — dupliquer d'abord, tester sur la copie, garder
l'original en filet de sécurité.
**Effet des réglages** : aucun paramètre ; duplication à l'identique (contenu, Masks, Blend
Modes) de chaque calque sélectionné.
**Images** : docs/procreate-handbook/photos/layers/layers-interface/02-layers-interface.png

### Delete (Layers Menu)
**Technique** : supprime définitivement tous les calques sélectionnés. Action destructive :
seul un Undo (deux doigts sur le canevas, ou le bouton Undo au bas de la barre latérale
Taille & Opacité) permet de revenir en arrière.
**Visuel** : entrée du Layers Menu, marquée « Danger » dans la doc officielle (avertissement
textuel, pas de confirmation modale documentée).
**Usage** : à utiliser en fin de nettoyage d'une œuvre (ex. supprimer tous les calques de
référence temporaires d'un coup) — sélectionner d'abord les calques à jeter, puis Delete en
une seule action plutôt que swiper chaque ligne. Piège : sans confirmation modale, un tap
malheureux avec une sélection trop large peut effacer plus que prévu — le réflexe de
vérification est de relire la liste des calques Secondary surlignés avant de taper Delete.
**Effet des réglages** : aucun paramètre ; suppression totale et immédiate, seul un Undo
rapide permet la récupération.
**Images** : docs/procreate-handbook/photos/layers/layers-interface/02-layers-interface.png

### Layer Name
**Technique** : nom personnalisable par calque, par défaut « Layer 1 », « Layer 2 »... par
ordre de création. Renommage via Layer Options > Rename (page Options).
**Visuel** : libellé texte à côté de la vignette, sur la ligne du calque.
**Usage** : essentiel dès qu'une œuvre dépasse une dizaine de calques — renommer au fil de la
création (« Esquisse », « Lignes », « Ombres », « BG ») évite d'avoir à deviner le contenu
via la vignette seule.
**Effet des réglages** : champ texte libre, aucune limite de caractères documentée ; purement
organisationnel, sans effet sur le rendu.
**Images** : docs/procreate-handbook/photos/layers/layers-interface/01-layers-interface.png

### Selected Layer (calque actif)
**Technique** : le calque affecté par tout dessin/peinture est mis en surbrillance ; un seul
calque actif (« Primary ») à la fois, changé par simple tap sur une autre ligne.
**Visuel** : fond bleu vif sur la ligne du calque actif dans le panneau.
**Usage** : vérification réflexe avant chaque nouveau trait — un artiste qui dessine sans
regarder le panneau peut se retrouver à peindre sur le mauvais calque ; le bleu vif est le
repère visuel à contrôler en cas de doute.
**Effet des réglages** : pas un réglage variable — un seul calque actif possible à la fois,
changement instantané par tap.
**Images** : docs/procreate-handbook/photos/layers/layers-interface/01-layers-interface.png

### Blend Mode (toggle du panneau)
**Technique** : petite lettre affichée à droite de chaque calque (« N » = Normal par défaut) ;
tap = ouvre le menu Blend Modes (voir page dédiée) pour mélanger visuellement le contenu de
plusieurs calques.
**Visuel** : lettre/symbole compact sur la ligne du calque, à droite de la vignette.
**Usage** : accès rapide au Blend Mode d'un calque précis sans passer par Layer Options ; un
artiste qui veut tester plusieurs modes sur un calque d'ombre ou de lumière tape
répétitivement cette lettre pour rouvrir le menu et changer de mode en quelques secondes.
**Effet des réglages** : voir page Blend Modes pour l'effet exact de chaque mode ; la lettre
affichée ici reflète toujours le mode actuellement actif sur ce calque précis.
**Images** : docs/procreate-handbook/photos/layers/layers-interface/01-layers-interface.png

### Visibility Checkbox
**Technique** : case à cocher par calque ; tap = bascule (toggle booléen) l'affichage du
contenu du calque sans en modifier les données.
**Visuel** : case cochée = calque visible ; case décochée = calque masqué.
**Usage** : sert à comparer rapidement une œuvre avec/sans un élément précis (ex. masquer un
calque de croquis avant un rendu final), sans risquer de perdre son contenu comme le ferait
un Clear.
**Effet des réglages** : bascule binaire uniquement ; pas de demi-mesure (pour une
transparence partielle, utiliser le slider Opacity du Blend Modes Menu à la place).
**Images** : docs/procreate-handbook/photos/layers/layers-interface/01-layers-interface.png

### Solo visibility
**Technique** : appui long (press-and-hold) sur la case de visibilité d'un calque isole ce
calque en aperçu, masquant temporairement tous les autres ; message « Solo visibility on »
affiché en haut de l'écran. Répéter l'appui long sur le calque actif désactive le mode
(message « Solo visibility off »). Cas limite documenté : les calques déjà masqués avant
l'activation du solo restent masqués après sa désactivation (l'état de visibilité individuel
n'est pas restauré automatiquement).
**Visuel** : message texte temporaire dans la barre supérieure ; aucun indicateur permanent
dans le panneau au-delà de l'état des cases à cocher.
**Usage** : pratique pour juger un calque de détail (texture, ombrage) isolément, sans le
contexte des autres calques qui pourrait fausser le jugement colorimétrique. Piège à connaître :
comme l'état des calques déjà masqués avant l'activation n'est pas restauré à la sortie, il
vaut mieux noter mentalement quels calques étaient déjà masqués avant d'activer le solo.
**Effet des réglages** : bascule binaire par calque, sans réglage d'intensité ; l'effet est
un masquage complet, pas une atténuation.
**Images** : docs/procreate-handbook/photos/layers/layers-interface/01-layers-interface.png

### Background Color (calque)
**Technique** : calque de fond intégré, présent dans toute nouvelle œuvre. Tap sur ce calque
ouvre le Color Panel pour changer la couleur de fond ; décocher sa case de visibilité rend le
fond transparent (utile pour un export PNG avec alpha).
**Visuel** : toujours la dernière ligne (la plus basse) du panneau Layers, non réordonnable.
**Usage** : premier geste en démarrant une nouvelle œuvre destinée à un fond coloré (ex. papier
crème plutôt que blanc pur) — changer la couleur de fond avant de commencer à dessiner évite
d'avoir à ajuster tous les calques de couleur a posteriori.
**Effet des réglages** : la couleur choisie occupe tout le fond de l'œuvre de façon uniforme ;
décocher la visibilité bascule instantanément vers un fond transparent (damier), sans réglage
intermédiaire de transparence partielle sur ce calque précis.
**Images** : docs/procreate-handbook/photos/layers/layers-interface/01-layers-interface.png

### Layer Options Menu (accès)
**Technique** : panneau Layers ouvert, un premier tap sur un calque le sélectionne (devient
Primary) ; un second tap sur ce même calque ouvre le menu Layer Options (détaillé en page
Options : Rename, Select, Copy, Fill, Clear, Alpha Lock, Mask, Clipping Mask, Drawing Assist,
Invert, Reference, Merge Down, Combine Down).
**Visuel** : pas d'icône dédiée ; interaction en deux taps successifs sur la même ligne.
**Usage** : porte d'entrée vers la quasi-totalité des opérations avancées sur un calque
individuel ; le réflexe à acquérir est de bien distinguer le premier tap (sélection) du
second (ouverture du menu) — taper deux fois trop vite sur un calque non sélectionné le
sélectionne seulement, sans ouvrir le menu.
**Effet des réglages** : pas un réglage en soi — point d'entrée vers les 13 actions détaillées
en page Options, chacune avec son propre effet.
**Images** : docs/procreate-handbook/photos/layers/layers-interface/03-layers-interface.jpg

---

## Create — https://help.procreate.com/procreate/handbook/layers/layers-create

Résumé : « Exercise fine control over every part of your image by placing each element on a
separate layer. »

### New Layer
**Technique** : ajoute un nouveau calque au projet, nommé séquentiellement par défaut, pour
séparer les éléments de l'œuvre.
**Visuel** : voir bouton Add ci-dessous (même mécanisme).
**Usage** : principe de base du workflow Procreate — un élément = un calque, pour pouvoir
l'éditer, le déplacer ou le supprimer indépendamment du reste sans jamais dessiner
directement sur un calque définitif partagé par plusieurs éléments.
**Effet des réglages** : pas de réglage ; chaque nouveau calque est vide et transparent par
défaut, prêt à recevoir du contenu.
**Images** : docs/procreate-handbook/photos/layers/layers-create/01-layers-create.png

### Add (bouton +)
**Technique** : bouton « + » en haut à droite du panneau Layers ; tap = ajoute un nouveau
calque directement au-dessus du calque actif.
**Visuel** : icône « + », toujours visible en tête de panneau.
**Usage** : geste répété en continu pendant le dessin ; bien vérifier quel calque est actif
juste avant de taper, puisque le nouveau calque se positionne toujours immédiatement
au-dessus de lui (et non en haut absolu de la pile si le calque actif n'est pas déjà tout en
haut).
**Effet des réglages** : pas de valeur réglable, un tap = un calque.
**Images** : docs/procreate-handbook/photos/adjustments/adjustments-blur/04-adjustments-blur.png (icône main « Left-Point » utilisée comme repère générique du geste de tap)

### New Private Layer
**Technique** : insertion d'un fichier ou d'une photo en tant que calque privé (« Private
Layer ») via Actions > Add. Un calque privé fonctionne comme un calque normal en tout point,
sauf qu'il est exclu des aperçus de Gallery, du Time-lapse replay et des exports vidéo — sans
avoir à le supprimer ni à couper sa visibilité. Usage typique : références/photos de travail
à ne jamais montrer dans le rendu final.
**Visuel** : pas d'indicateur distinct documenté dans le panneau Layers lui-même ; le
comportement se joue au moment de l'ajout (section Actions > Add) et au moment de l'export.
**Usage** : import d'une photo de référence (pose, palette de couleur, croquis d'un autre
artiste) en Private Layer avant de commencer à dessiner par-dessus — garde la référence
visible à l'écran pendant le travail tout en garantissant qu'elle n'apparaîtra jamais dans un
export, un partage de Time-lapse ou une capture publique de l'œuvre.
**Effet des réglages** : pas de réglage d'intensité ; c'est un statut binaire posé une fois à
l'import (privé ou non), qui exclut totalement le calque des sorties publiques.
**Images** : docs/procreate-handbook/photos/layers/layers-create/03-layers-create.png

### Background Color (création)
**Technique** : à la création d'une œuvre, le calque Background Color est blanc par défaut.
Tap sur ce calque ouvre le Color Panel pour choisir une nouvelle couleur ; « Done » valide.
**Visuel** : Color Panel invoqué en overlay depuis le panneau Layers.
**Usage** : à faire tout de suite après la création du canevas si l'œuvre est pensée pour un
fond non blanc (papier teinté, ambiance colorée) — changer le fond après avoir dessiné dessus
obligerait à vérifier la lisibilité de chaque calque par-dessus.
**Effet des réglages** : la teinte choisie dans le Color Panel remplace intégralement et
uniformément le blanc par défaut ; aucun dégradé ni texture possible sur ce calque de fond,
seule une couleur plate.
**Images** : docs/procreate-handbook/photos/layers/layers-create/05-layers-create.jpg

### Transparent Background
**Technique** : décocher la case de visibilité du calque Background Color désactive le fond
et le rend transparent — utile pour une œuvre destinée à un export avec canal alpha.
**Visuel** : case de visibilité à droite du calque Background Color, tout en bas du panneau.
**Usage** : à activer avant l'export si l'œuvre est destinée à être superposée à autre chose
(sticker, logo, élément de montage) — sans quoi l'export PNG conserverait un fond blanc opaque
qui masquerait ce qu'il y a derrière.
**Effet des réglages** : bascule binaire ; décoché = fond totalement transparent (canal alpha
à 0 sur cette zone), coché = fond opaque dans la couleur choisie. Pas de transparence
partielle possible sur ce calque précis.
**Images** : docs/procreate-handbook/photos/layers/layers-create/03-layers-create.png

---

## Organize — https://help.procreate.com/procreate/handbook/layers/layers-organize

Résumé : « Move, Lock, Duplicate and Delete layers. A touch or swipe puts all the most
commonly used layer controls at your fingertips. » Modèle de sélection double (Primary +
Secondary) au cœur de la page.

### Primary Layer
**Technique** : tap sur un calque dans le panneau = le désigne comme calque actif (Primary).
Un seul Primary possible à la fois ; c'est le seul calque affecté par le dessin/la peinture.
**Visuel** : surbrillance bleu vif du calque Primary dans le panneau.
**Usage** : contrôle de base à vérifier avant chaque geste de dessin ; un artiste qui bascule
souvent entre plusieurs calques (ex. ligne / couleur / ombre) prend l'habitude de taper le
calque cible juste avant de poser le stylet sur le canevas.
**Effet des réglages** : un seul Primary à la fois, changement instantané, aucune valeur
réglable au-delà du choix du calque.
**Images** : docs/procreate-handbook/photos/layers/layers-organize/01-layers-organize.png

### Secondary Layers
**Technique** : swipe droite sur un calque = l'ajoute à la sélection en tant que calque
Secondary. Nombre illimité de calques Secondary simultanés (contrairement au Primary, unique).
Le dessin/la peinture n'affecte jamais les calques Secondary, seulement le Primary.
**Visuel** : surbrillance bleu foncé (plus sombre que le Primary) sur chaque calque Secondary.
**Usage** : étape préparatoire avant une action en lot (Group, Delete, Transform groupé) —
swiper chaque calque concerné pour construire la sélection avant de lancer l'action, plutôt
que de répéter l'action calque par calque.
**Effet des réglages** : sélection illimitée, purement additive (chaque swipe ajoute un
calque de plus à la sélection en cours) ; re-swiper un calque déjà Secondary le retire de la
sélection.
**Images** : docs/procreate-handbook/photos/layers/layers-organize/02-layers-organize.png

### Utilisation des calques sélectionnés (Selection/Transform en lot)
**Technique** : toute action de Selection ou de Transformation s'applique à l'ensemble des
calques sélectionnés (Primary + Secondary). Restriction documentée : impossible d'appliquer
des Adjustments avec plusieurs calques sélectionnés. Cut/Copy ne s'appliquent qu'au Primary.
**Visuel** : quand un calque Secondary est sélectionné, deux nouveaux boutons apparaissent en
haut à droite du panneau Layers : Delete et Group (agissent sur tous les calques sélectionnés).
**Usage** : typiquement utilisé pour repositionner ou redimensionner un sujet complet composé
de plusieurs calques (ex. un personnage en ligne + couleur + ombre) sans avoir à les fusionner
au préalable — sélectionner tous les calques du sujet, puis lancer Transform une seule fois.
**Effet des réglages** : l'action lancée (Transform, Cut, etc.) s'applique identiquement et
simultanément à tous les calques sélectionnés ; les Adjustments restent une exception non
disponible en sélection multiple.
**Images** : docs/procreate-handbook/photos/layers/layers-organize/02-layers-organize.png

### Sélection de calque vs sélection de contenu
**Technique** : Procreate distingue la sélection de calques entiers (mécanisme ci-dessus, ou
via Layer Options > Select pour sélectionner tous les pixels d'un calque) de la sélection
d'une partie du contenu d'un calque via les outils de Sélection (Selection Tools, voir section
Selections du Handbook).
**Visuel** : pas d'élément graphique propre, renvoi croisé documentaire.
**Usage** : distinction à bien avoir en tête pour choisir le bon outil : sélectionner des
CALQUES (panneau Layers) pour déplacer/transformer des blocs entiers de l'œuvre ; sélectionner
du CONTENU (Selection Tools) pour isoler une zone précise à l'intérieur d'un seul calque.
**Effet des réglages** : n'est pas un réglage — c'est un choix de méthode qui détermine quel
outil utiliser ensuite.
**Images** : (aucune image dédiée sur cette sous-section)

### Layer Select (geste)
**Technique** : raccourci pour sélectionner un calque en touchant directement son contenu sur
le canevas, sans passer par le panneau Layers. Avec Layer Select actif, le contenu propre à
chaque calque se surligne au passage du doigt/du Pencil ; relâcher = sélectionne le calque
survolé (barre supérieure confirme la sélection). Si plusieurs calques se superposent à
l'endroit touché, un panneau popup liste tous les calques disponibles à cet endroit pour un
choix explicite. Activation : Actions > Prefs > Gesture Controls > Layer Select (réglages
indépendants pour le toucher et l'Apple Pencil).
**Visuel** : surlignage dynamique du contenu pendant le survol ; popup de choix en cas
d'ambiguïté ; barre supérieure affichant le nom du calque sélectionné.
**Usage** : accélère le travail sur une œuvre à nombreux calques — au lieu d'ouvrir le panneau
Layers et de chercher visuellement le bon calque parmi des vignettes similaires, on touche
directement l'élément voulu sur le canevas pour basculer dessus.
**Effet des réglages** : à activer une fois dans les préférences de gestes ; une fois actif,
chaque contact sur le canevas (selon la configuration touch/Pencil choisie) déclenche la
sélection au lieu du dessin — à désactiver si l'on veut recommencer à dessiner normalement.
**Images** : (aucune image dédiée ; renvoi vers la section Gestures d'Interface & Gestures)

### Layer Select avec Apple Pencil Pro (squeeze)
**Technique** : sur Apple Pencil Pro, Layer Select peut être assigné au geste de pression
latérale (squeeze) dans Gesture Controls, avec retour haptique confirmant le déclenchement.
Cas limite : le squeeze ne peut être assigné qu'à un seul geste à la fois — l'assigner à Layer
Select désactive tout autre geste squeeze précédemment configuré.
**Visuel** : réglage dans Gesture Controls (pas de capture dédiée).
**Usage** : pour les artistes équipés d'un Apple Pencil Pro, permet de sélectionner un calque
d'un simple pincement du stylet sans changer d'outil ni toucher l'écran avec un doigt libre —
utile en dessin à une seule main.
**Effet des réglages** : assignation exclusive ; configurer squeeze pour Layer Select
désactive automatiquement toute autre fonction précédemment liée au squeeze (ex. affichage
rapide de la palette de couleurs).
**Images** : (aucune)

### Group Layers — Create
**Technique** : sélectionner plusieurs calques (le chevron du Layers Menu passe en bleu),
puis tap sur Layers Menu > Group pour créer un Layer Group contenant les calques sélectionnés.
**Visuel** : chevron du libellé « Layers » en surbrillance bleue lors d'une multi-sélection.
**Usage** : à faire dès qu'un ensemble de calques forme un sujet cohérent (ex. tous les
calques d'un même personnage ou d'un même objet) — grouper tôt facilite le rangement plutôt
que de retrouver une pile de 40 calques non organisés en fin d'œuvre.
**Effet des réglages** : aucun paramètre ; le groupe nouvellement créé prend la position dans
la pile du calque sélectionné le plus haut, en conservant l'ordre relatif interne.
**Images** : (aucune image dédiée sur cette sous-étape)

### Group Layers — View (expand/collapse)
**Technique** : une flèche à droite du Group permet de l'étendre ou de le replier à tout
moment, sans affecter son contenu.
**Visuel** : chevron/flèche cliquable en bout de ligne du Group.
**Usage** : replier les groupes non concernés par le travail en cours pour réduire la
longueur du panneau Layers et naviguer plus vite jusqu'au calque qu'on cherche.
**Effet des réglages** : purement visuel, aucun effet sur le rendu ni sur l'ordre des calques
à l'intérieur du groupe.
**Images** : (aucune image dédiée)

### Group Layers — Select
**Technique** : un Group se sélectionne comme un calque normal : swipe droite = sélection
Secondary (équivaut à sélectionner tous les calques du groupe) ; tap = sélection Primary,
activant Selection et Transform sur l'ensemble du groupe. Exception : peindre, lisser (smudge)
ou gommer avec un groupe sélectionné en Primary déclenche automatiquement Layer Select pour
choisir le calque précis du groupe à modifier ; les Adjustments restent exclues d'une
sélection multi-calques/groupe.
**Visuel** : mêmes surbrillances bleu vif (Primary) / bleu foncé (Secondary) que pour un
calque simple.
**Usage** : tap sur un Group pour le déplacer/transformer en bloc (ex. repositionner tout un
personnage groupé) ; si l'envie de peindre directement dessus survient, Procreate bascule
automatiquement vers Layer Select pour forcer le choix du calque précis à l'intérieur du
groupe plutôt que de deviner.
**Effet des réglages** : identique au comportement Primary/Secondary d'un calque simple, mais
appliqué à l'ensemble du contenu du groupe.
**Images** : (aucune image dédiée)

### Group Layers — Ungroup
**Technique** : tap sur le nom du groupe dans le panneau ouvre un popup, tap sur « Ungroup ».
Si le groupe appartient à une hiérarchie de groupes imbriqués, les calques dégroupés remontent
au groupe parent immédiatement supérieur (pas directement à la racine).
**Visuel** : popup contextuel avec l'option Ungroup.
**Usage** : à utiliser quand un regroupement n'a plus lieu d'être (ex. besoin de traiter à
nouveau les calques individuellement) ; sur une hiérarchie de groupes imbriqués, prévoir de
répéter l'opération plusieurs fois si l'on veut remonter jusqu'à la racine.
**Effet des réglages** : aucun paramètre ; dissout le groupe sans toucher au contenu ni à
l'ordre relatif des calques qu'il contenait.
**Images** : (aucune image dédiée)

### Move — Move Layers and Layer Groups
**Technique** : tap-and-hold sur un calque ou un Layer Group pour le « décrocher », puis
glisser vers le haut ou le bas pour changer sa position dans la pile ; relâcher fixe le
nouvel ordre.
**Visuel** : geste de type drag-and-drop, retour visuel de la ligne suivant le doigt.
**Usage** : geste courant pour corriger l'ordre de superposition d'une œuvre déjà avancée
(ex. faire passer un calque d'ombre sous un calque de ligne) sans avoir à recréer le contenu.
**Effet des réglages** : le nouvel ordre dans la pile détermine directement l'ordre de rendu
visuel (haut de panneau = devant, bas = derrière) ; aucune valeur numérique, juste une
position relative.
**Images** : docs/procreate-handbook/photos/layers/layers-organize/04-layers-organize.png

### Move — Move Primary and Secondary Layers ensemble
**Technique** : si des calques Secondary sont sélectionnés en plus du Primary, déplacer le
Primary entraîne avec lui tous les calques Secondary sélectionnés (déplacement groupé).
**Visuel** : (pas de capture dédiée distincte du geste Move ci-dessus)
**Usage** : pratique pour réordonner plusieurs calques d'un même sujet en une seule
manipulation, sans les grouper définitivement au préalable.
**Effet des réglages** : les calques Secondary suivent la position relative du Primary
déplacé, en conservant leur ordre interne les uns par rapport aux autres.
**Images** : docs/procreate-handbook/photos/layers/layers-organize/05-layers-organize.png

### Move — Move Layers Between Canvases
**Technique** : touch-and-hold pour décrocher un calque, puis tap sur d'autres calques pour
les ajouter à la pile en main ; tap sur le bouton Gallery avec un autre doigt (geste
multi-doigts, un doigt maintient la pile, un autre navigue) pour déposer les calques dans une
autre toile ou dans la Gallery.
**Visuel** : geste multi-doigts combiné (un doigt maintient, l'autre navigue).
**Usage** : sert à réutiliser un élément (motif, personnage) dessiné sur une œuvre dans une
autre œuvre, sans passer par un export/import de fichier — pratique pour construire une
bibliothèque d'éléments réutilisables à la volée.
**Effet des réglages** : dépend de la destination du dépôt (voir les deux entrées suivantes) ;
le geste de maintien lui-même n'a pas de réglage, seule la destination change le résultat.
**Images** : docs/procreate-handbook/photos/layers/layers-organize/06-layers-organize.png

### Move — Drop Layers to Create New Canvas
**Technique** : déposer des calques tenus en main directement dans la Gallery crée une
nouvelle toile par calque déposé. Les dimensions de chaque nouvelle toile reprennent celles
de la toile d'origine.
**Visuel** : dépose dans la grille de la Gallery.
**Usage** : moyen rapide d'extraire un calque de son contexte pour en faire une œuvre
autonome (ex. isoler un élément pour le retravailler ou le partager séparément).
**Effet des réglages** : une nouvelle toile par calque déposé (pas de fusion si plusieurs
calques sont tenus en main : chacun devient sa propre toile) ; dimensions héritées
automatiquement de la toile d'origine, non modifiables à ce stade.
**Images** : docs/procreate-handbook/photos/layers/layers-organize/07-layers-organize.png

### Move — Drop Layers to Add to Existing Canvas
**Technique** : en tenant des calques dans la Gallery, tap avec un autre doigt sur la toile de
destination ; une fois la toile chargée, ouvrir le panneau Layers et y déposer les calques.
Cas limite documenté : les calques importés par cette méthode sont transférés comme de
simples images — ils perdent leurs Blend Modes, Masks et autres données spécifiques au calque.
**Visuel** : dépose dans le panneau Layers de la toile de destination.
**Usage** : pour composer une nouvelle œuvre à partir d'éléments existants (ex. assembler un
décor et un personnage dessinés séparément) ; à réserver aux cas où la perte des Blend Modes/
Masks d'origine n'est pas gênante, sinon les recréer manuellement après import.
**Effet des réglages** : le contenu visuel est préservé, mais tout réglage de calque
non-pixel (Blend Mode, Mask, Alpha Lock) est perdu au passage — le calque arrive « à plat ».
**Images** : docs/procreate-handbook/photos/layers/layers-organize/08-layers-organize.png

### Lock (verrouillage de calque)
**Technique** : swipe droite-à-gauche sur un calque ou un Layer Group révèle un bouton Lock ;
tap = verrouille le calque contre toute édition accidentelle. Un cadenas apparaît alors à
côté du nom. Pour déverrouiller : swipe droite-à-gauche puis tap Unlock.
**Visuel** : petit symbole de cadenas accolé au nom du calque verrouillé.
**Usage** : à activer sur un calque jugé définitif (ex. le trait encré final) avant d'attaquer
la couleur sur les calques du dessus, pour éviter tout geste accidentel qui l'abîmerait.
**Effet des réglages** : bascule binaire ; verrouillé = aucune édition possible (dessin,
déplacement, transformation, suppression tous bloqués) jusqu'au déverrouillage explicite.
**Images** : docs/procreate-handbook/photos/layers/layers-organize/10-layers-organize.png

### Duplicate (calque, geste swipe)
**Technique** : swipe droite-à-gauche sur un calque ou Layer Group révèle le bouton
Duplicate ; la copie reproduit intégralement les Masks, Blend Modes et le contenu artistique
de l'original. Cas limite documenté : le nombre maximal de calques d'une œuvre varie selon la
taille du canevas ; à la limite atteinte, il faut fusionner (Merge) des calques pour libérer
de la place avant de pouvoir dupliquer.
**Visuel** : bouton révélé par swipe, aux côtés de Lock et Delete.
**Usage** : filet de sécurité avant un essai risqué sur un calque précis (ex. avant un
Adjustment ou une déformation) — dupliquer, tester sur la copie, garder l'original visible
mais masqué en cas de besoin de retour arrière.
**Effet des réglages** : copie à l'identique, aucun paramètre de variation ; si la limite de
calques du canevas est atteinte, l'action échoue silencieusement tant qu'on n'a pas libéré de
la place par un Merge.
**Images** : docs/procreate-handbook/photos/layers/layers-organize/10-layers-organize.png

### Delete (calque, geste swipe)
**Technique** : swipe droite-à-gauche révèle le bouton Delete ; suppression annulable par
Undo (deux doigts) tant qu'on ne quitte pas ou ne met pas l'app en arrière-plan — passé ce
point (ou l'historique d'Undo épuisé), la suppression est définitive.
**Visuel** : bouton révélé par swipe, généralement en rouge (convention iOS), aux côtés de
Lock et Duplicate.
**Usage** : nettoyage courant en cours de travail (ex. supprimer un calque d'essai raté) ; le
réflexe de sécurité est de vérifier qu'on ne quitte pas l'app juste après une suppression dont
on n'est pas sûr, pour garder l'option Undo disponible.
**Effet des réglages** : aucun paramètre ; suppression totale du calque et de son contenu,
récupérable uniquement par Undo immédiat.
**Images** : docs/procreate-handbook/photos/layers/layers-organize/10-layers-organize.png

---

## Options — https://help.procreate.com/procreate/handbook/layers/layers-options

Résumé : « Rename, Select, Copy, Fill and Clear. Master powerful Alpha, Mask, Reference and
Merge functions through the Layer Options menu. »

### Accès au Layer Options Menu
**Technique** : dans le panneau Layers, un premier tap sélectionne un calque, un second tap
sur ce même calque ouvre le menu Layer Options.
**Visuel** : menu contextuel ancré près du calque sélectionné.
**Usage** : point de passage obligé pour toutes les opérations décrites ci-dessous ; bien
distinguer le premier tap (sélection simple) du second (ouverture du menu) pour éviter de
rouvrir accidentellement le menu sur le mauvais calque.
**Effet des réglages** : pas un réglage — point d'entrée vers les 13 actions ci-dessous.
**Images** : docs/procreate-handbook/photos/layers/layers-options/01-layers-options.png

### Rename
**Technique** : les calques créés portent un nom séquentiel par défaut (Layer 1, Layer 2...).
Layer Options > Rename ouvre l'édition du libellé ; valider avec Return ou en tapant ailleurs
sur le canevas ferme le clavier et confirme le nouveau nom.
**Visuel** : champ texte en édition inline sur la ligne du calque.
**Usage** : à faire au fur et à mesure de la création des calques plutôt qu'en fin d'œuvre,
pour ne jamais perdre le fil sur une pile qui grossit.
**Effet des réglages** : champ texte libre, purement organisationnel, sans effet sur le rendu
ni sur l'ordre du calque.
**Images** : docs/procreate-handbook/photos/layers/layers-options/01-layers-options.png

### Select (contenu du calque)
**Technique** : Layer Options > Select sélectionne le contenu peint/collé du calque, avec un
raccourci équivalent : maintenir deux doigts sur un calque. La quantité sélectionnée dépend
du canal alpha (opacité) du contenu — plus l'opacité est élevée, plus la sélection est
« pleine ». Usage recommandé : ajouter du détail (ombrage, texture, couleur) sur du contenu
déjà présent à travers plusieurs calques. Mise en garde officielle : ne pas utiliser Select
si le but est simplement de déplacer/copier tout le contenu du calque — préférer alors
sélectionner le calque dans le panneau puis utiliser l'outil Transform.
**Visuel** : zone hors sélection marquée par des hachures diagonales mobiles (marching ants
animés en diagonale).
**Usage** : typiquement enchaîné avec un Adjustment ou un remplissage : sélectionner le
contenu d'un calque de silhouette, puis peindre/ajuster uniquement à l'intérieur de cette
forme sur un AUTRE calque superposé — technique fréquente pour ajouter ombre ou texture sans
déborder.
**Effet des réglages** : la sélection est proportionnelle à l'opacité du contenu (un pixel à
50 % d'opacité n'est sélectionné qu'à moitié) — plus le contenu du calque est opaque, plus la
sélection obtenue est « franche » et sans dégradé de bord.
**Images** : docs/procreate-handbook/photos/adjustments/adjustments-blur/04-adjustments-blur.png (repère générique tap)

### Copy (Layer Options)
**Technique** : Layer Options > Copy copie le calque actif dans le presse-papiers ; collable
dans un autre calque, une autre toile Procreate, un e-mail ou une autre application.
**Visuel** : entrée de menu simple, pas de confirmation visuelle documentée au-delà du geste.
**Usage** : pour transférer un élément vers un autre document (une autre œuvre Procreate,
mais aussi hors de l'app) sans passer par un export de fichier.
**Effet des réglages** : aucun paramètre ; copie fidèle du contenu pixel du calque actif à
l'instant du tap.
**Images** : docs/procreate-handbook/photos/actions/actions-interface/02-actions-interface.png

### Fill Layer
**Technique** : Layer Options > Fill Layer remplit l'intégralité du calque avec la couleur
actuellement sélectionnée, en écrasant tout autre contenu du calque. Avec Alpha Lock activé,
Fill Layer ne colore que l'art déjà présent sur le calque, laissant les zones transparentes
intactes (cas d'usage combiné très documenté).
**Visuel** : entrée de menu ; effet immédiat et total sur le calque au moment du tap.
**Usage** : deux usages très différents selon l'état d'Alpha Lock : SANS Alpha Lock, sert à
créer rapidement un calque de fond uni (ex. fond de couleur derrière un dessin) ; AVEC Alpha
Lock activé au préalable, sert à recolorer en un tap tout le contenu déjà posé sur un calque
(ex. changer la couleur d'un aplat existant sans le redessiner).
**Effet des réglages** : la couleur active au moment du tap remplace tout (sans Alpha Lock)
ou seulement les pixels déjà opaques (avec Alpha Lock) ; pas de dégradé, remplissage plat et
uniforme dans les deux cas.
**Images** : docs/procreate-handbook/photos/layers/layers-options/04-layers-options.jpg

### Clear
**Technique** : Layer Options > Clear vide instantanément tout le contenu du calque, sans
changer son nom, son Blend Mode ni son opacité. Réglages fins disponibles via Actions > Prefs
> Gesture Controls > Clear Layer (raccourcis tactiles et Pencil configurables).
**Visuel** : entrée de menu ; effacement immédiat et total.
**Usage** : pour repartir de zéro sur un calque précis sans avoir à le supprimer et en
recréer un nouveau (conserve le nom et les réglages du calque, contrairement à Delete).
**Effet des réglages** : vide totalement le contenu pixel ; nom, Blend Mode et opacité du
calque restent inchangés — seul un raccourci de geste est configurable, pas d'intensité
partielle.
**Images** : docs/procreate-handbook/photos/layers/layers-options/05-layers-options.png

### Alpha Lock
**Technique** : verrouille la transparence d'un calque — seules les zones déjà peintes
peuvent recevoir de nouvelles touches de peinture/dessin ; les zones transparentes restent
intouchables. Activation : Layer Options > Alpha Lock, ou raccourci swipe gauche-à-droite à
deux doigts sur le calque. Idéal pour ajouter texture/détail/ombrage sans déborder du
silhouette déjà posée.
**Visuel** : fond en damier (checkered) affiché dans la vignette du calque quand Alpha Lock
est actif.
**Usage** : séquence typique — dessiner d'abord une silhouette pleine sur un calque, activer
Alpha Lock, puis peindre librement ombres et détails par-dessus en sachant qu'aucun trait ne
pourra jamais déborder hors de la silhouette d'origine. À désactiver temporairement seulement
pour agrandir la forme elle-même, puis réactiver.
**Effet des réglages** : bascule binaire ; actif = toute nouvelle touche de couleur est
« bridée » à l'intérieur des pixels déjà opaques du calque, sans exception. Se combine
particulièrement bien avec Fill Layer (voir ci-dessus) pour un recolorage en un tap.
**Images** : docs/procreate-handbook/photos/layers/layers-options/06-layers-options.png

### Mask (créer un Layer Mask)
**Technique** : Layer Options > Mask crée un Layer Mask attaché directement au-dessus du
calque actif (visuellement en dessous dans la liste du panneau, mais fonctionnellement lié).
Le masque s'édite en niveaux de gris : les valeurs claires révèlent le calque parent, les
valeurs sombres le masquent, les gris intermédiaires modulent l'opacité de façon non
destructive.
**Visuel** : ligne dédiée « Mask » rattachée au calque, distincte visuellement d'un calque
normal.
**Usage** : à préférer à une gomme directe quand on veut pouvoir revenir en arrière sans
perte — créer le Mask, puis peindre en noir pour cacher des zones, en blanc pour les révéler
à nouveau, sans jamais détruire le contenu original du calque parent.
**Effet des réglages** : niveaux de gris continus (pas seulement noir/blanc) — un gris à 50 %
peint sur le masque rend le calque parent semi-transparent à cet endroit précis ; à comparer
avec Alpha Lock (qui contraint la PEINTURE) et Clipping Mask (qui contraint la VISIBILITÉ
d'un calque entier par la forme d'un autre) : le Mask est l'outil le plus fin des trois,
réglable en continu et non destructif.
**Images** : docs/procreate-handbook/photos/layers/layers-options/07-layers-options.png

### Clipping Mask (Layer Options)
**Technique** : Layer Options > Clipping Mask transforme le calque sélectionné en masque
d'écrêtage, visible uniquement à travers les zones opaques du calque immédiatement en
dessous. Contrairement à un calque Alpha Locked, un Clipping Mask est un calque indépendant
et déplaçable : on peut le faire glisser d'un calque à un autre, ou empiler plusieurs Clipping
Masks au-dessus d'un même calque de base. Cas limite documenté : l'option Clipping Mask n'est
pas disponible si le calque sélectionné est déjà le calque le plus bas de la pile (rien en
dessous pour s'y accrocher). Suppression : swipe droite-à-gauche sur le Clipping Mask, puis
Delete.
**Visuel** : icône/étiquette indiquant le rattachement au calque du dessous.
**Usage** : à choisir plutôt qu'Alpha Lock quand on veut garder l'effet appliqué sur un
calque SÉPARÉ et déplaçable — par exemple empiler plusieurs Clipping Masks indépendants
(un pour l'ombre, un pour la lumière, un pour la texture) au-dessus d'un même calque de base,
chacun réglable et supprimable individuellement sans toucher aux autres.
**Effet des réglages** : la forme du calque du dessous (opacité incluse) détermine
exactement ce qui reste visible du Clipping Mask ; contrairement à Mask (qui module la
visibilité du calque PARENT lui-même), le Clipping Mask module la visibilité du calque qui le
porte, en fonction d'un AUTRE calque de référence en dessous.
**Images** : docs/procreate-handbook/photos/layers/layers-options/08-layers-options.jpg

### Drawing Assist (Layer Options)
**Technique** : Layer Options > Drawing Assist active/désactive l'automatisation des traits
en lien avec les Drawing Guides actifs (accroche/« snap » à une grille ou une perspective ;
combiné à Symmetry, reflète les traits sur le canevas). Toggle simple, à répéter pour
désactiver.
**Visuel** : entrée de menu sans réglage additionnel dans ce sous-menu (les réglages fins sont
sur l'écran Drawing Guides, voir section Guides).
**Usage** : accès rapide pour activer/désactiver l'assistance sur UN calque précis sans passer
par l'écran Drawing Guides complet — pratique quand on veut dessiner un élément assisté puis
repasser immédiatement à main levée sur le même calque.
**Effet des réglages** : bascule binaire ; l'effet exact dépend du type de guide actuellement
configuré (voir pages 2D Grid / Isometric / Perspective / Symmetry pour le détail).
**Images** : docs/procreate-handbook/photos/layers/layers-interface/01-layers-interface.png

### Invert
**Technique** : Layer Options > Invert remplace chaque couleur du calque par sa couleur
complémentaire opposée. Toggle réversible (répéter l'action pour revenir aux teintes
d'origine).
**Visuel** : entrée de menu, effet immédiat sur tout le calque.
**Usage** : utile pour un effet rapide de négatif, ou pour visualiser un dessin sous un angle
différent (ex. repérer des erreurs de valeur en inversant temporairement les couleurs).
**Effet des réglages** : inversion complète et instantanée de toutes les couleurs du calque
(teinte, saturation et luminosité complémentaires) ; pas de réglage partiel, tout ou rien.
**Images** : (aucune image dédiée)

### Reference
**Technique** : Layer Options > Reference désigne un calque comme référence pour ColorDrop :
tout ColorDrop effectué sur n'importe quel autre calque actif se comporte comme s'il
« coulait » dans les lignes encrées du calque Reference, en respectant ses contours. Cas
d'usage documenté : cartoonistes/concept artists qui gardent les remplissages de couleur et
le trait encré sur des calques séparés, éditables indépendamment.
**Visuel** : le calque marqué Reference affiche le libellé « Reference » sous son nom dans le
panneau.
**Usage** : workflow BD/manga classique — dessiner le trait encré sur un calque, le marquer
Reference, puis créer un ou plusieurs calques de couleur en dessous ou au-dessus ; le
ColorDrop sur ces calques de couleur respecte alors les contours du trait sans jamais avoir à
sélectionner de zone au préalable, même si le trait et la couleur restent éditables
séparément.
**Effet des réglages** : statut binaire par calque (un seul calque Reference actif à la
fois, implicitement) ; l'effet se propage à TOUT ColorDrop lancé ailleurs dans l'œuvre tant
que ce calque reste marqué Reference.
**Images** : docs/procreate-handbook/photos/layers/layers-options/01-layers-options.png

### Merge Down
**Technique** : Layer Options > Merge Down combine le calque actif avec le calque
immédiatement en dessous ; les deux deviennent un seul calque, non séparables ensuite. Toute
Blend Mode appliquée se répercute sur les pixels du calque du dessous ; tout Alpha Lock actif
est ignoré au moment de la fusion. Raccourci : pincer (pinch) ensemble le calque du haut et
celui du bas d'une sélection pour fusionner tous les calques intermédiaires en une seule
fois. Réversible immédiatement par un tap à deux doigts (Undo), mais pas de « dé-fusion »
ultérieure une fois qu'on a continué à peindre.
**Visuel** : geste de pincement (pinch) illustré par l'icône main « Pinch-Open ».
**Usage** : à réserver aux calques dont on est sûr qu'ils ne seront plus édités séparément —
typiquement en fin de phase de travail pour rester sous la limite de calques du canevas. Le
raccourci pinch est le geste le plus rapide pour fusionner un gros paquet de calques
intermédiaires d'un coup plutôt que Merge Down répété.
**Effet des réglages** : aucun paramètre ; la fusion applique le Blend Mode du calque du
dessus aux pixels du calque du dessous de façon permanente, et ignore tout Alpha Lock actif
au moment de l'opération — à désactiver l'Alpha Lock avant de fusionner si son effet doit
être préservé visuellement (il l'est de toute façon dans le rendu déjà peint).
**Images** : docs/procreate-handbook/photos/layers/layers-options/10-layers-options.png

### Combine Down
**Technique** : Layer Options > Combine Down regroupe le calque actif et le calque
immédiatement en dessous dans un Layer Group. Si ce calque du dessous appartient déjà à un
Group, le calque actif rejoint ce Group existant. Fonctionne aussi pour combiner un Group
avec un calque, ou deux Groups entre eux.
**Visuel** : entrée de menu, résultat visible comme un nouveau Group dans le panneau.
**Usage** : alternative à Merge Down quand on veut RANGER deux calques ensemble sans perdre
la possibilité de les éditer séparément plus tard — à choisir plutôt que Merge Down dès qu'un
doute existe sur le caractère définitif de la fusion.
**Effet des réglages** : aucun paramètre ; contrairement à Merge Down, le contenu et les
réglages de chaque calque restent intacts et éditables individuellement à l'intérieur du
nouveau Group.
**Images** : docs/procreate-handbook/photos/layers/layers-options/12-layers-options.png

---

## Blend Modes — https://help.procreate.com/procreate/handbook/layers/layers-blend

Résumé : « By default, content on a layer is opaque and covers up the contents of layers
underneath it. But there are other ways the objects and colors on two layers can interact and
blend. Blend Modes open up all kinds of interesting visual possibilities. »

### Change Blend Mode (accès)
**Technique** : ouvrir le panneau Layers (icône deux rectangles) ; à droite de chaque calque,
une ou plusieurs lettres indiquent le Blend Mode actif (« N » = Normal par défaut). Tap sur
cette lettre ouvre le menu Blend Modes.
**Visuel** : lettre(s) compacte(s) sur la ligne du calque, à droite de la vignette.
**Usage** : accès rapide au Blend Mode d'un calque précis pendant le dessin, sans quitter le
panneau Layers ; un artiste qui compose des ombres/lumières sur des calques séparés tape
souvent cette lettre pour changer de mode à la volée en comparant les rendus.
**Effet des réglages** : la lettre affichée reflète toujours le mode actif ; elle change
selon le mode choisi (chaque mode a son abréviation propre dans l'UI).
**Images** : docs/procreate-handbook/photos/layers/layers-blend/01-layers-blend.png

### Blend Modes Menu
**Technique** : menu en deux parties — le nom du Blend Mode courant (tap = ouvre la liste
déroulante complète des modes, avec preview en temps réel sur le calque à chaque défilement)
et un slider Opacity. Fermeture : tap en dehors de la liste.
**Visuel** : liste déroulante scrollable ; chaque mode survolé s'applique immédiatement en
aperçu au calque actif.
**Usage** : méthode recommandée pour choisir un mode par ESSAI VISUEL plutôt que par
théorie — faire défiler la liste doigt sur l'écran en observant le rendu en temps réel sur le
calque actif, puis s'arrêter sur le mode qui produit l'effet recherché.
**Effet des réglages** : chaque mode survolé s'applique immédiatement en aperçu ; rien n'est
committé tant qu'on ne tape pas en dehors de la liste pour fermer le menu (le dernier mode
survolé reste actif à la fermeture).
**Images** : docs/procreate-handbook/photos/layers/layers-blend/01-layers-blend.png

### Opacity (dans Blend Modes Menu)
**Technique** : slider contrôlant la transparence du calque entier (ignore toute sélection en
cours). En mode Normal, opacité maximale = les objets opaques du calque bloquent totalement
ceux du dessous ; dans les autres Blend Modes, l'opacité module plutôt l'intensité couleur ou
l'obscurcissement. Slider vers la gauche = plus transparent, vers la droite = plus solide.
Raccourci : double-tap à deux doigts sur un calque fait apparaître une barre bleue étroite en
haut du canevas ; glisser le doigt à gauche/droite ajuste l'opacité sans ouvrir le menu.
**Visuel** : slider horizontal sous le nom du Blend Mode ; raccourci = barre bleue fine en
haut du canevas.
**Usage** : quasiment systématique après avoir choisi un Blend Mode fort (ex. Multiply,
Overlay, Hard Light) — réduire l'opacité pour adoucir un effet trop marqué est le réglage fin
le plus courant en pratique, souvent plus déterminant que le choix du mode lui-même.
**Effet des réglages** : à 100 %, l'effet du Blend Mode est plein ; en baissant vers 0 %, on
mélange progressivement le rendu du Blend Mode avec le rendu Normal d'origine — le raccourci
à deux doigts permet ce réglage sans quitter le canevas, donc sans perdre le contexte visuel
de l'œuvre entière pendant l'ajustement.
**Images** : docs/procreate-handbook/photos/layers/layers-blend/01-layers-blend.png

### Multiply
**Technique** : multiplie la luminosité de la couleur de base par la couleur de mélange ;
résultat plus sombre et plus intense, degré d'assombrissement dépendant de la luminosité du
calque de mélange. Idéal pour assombrir des images ou créer des ombres.
**Usage** : le mode le plus utilisé pour peindre des ombres sur un calque séparé au-dessus
du dessin principal — peindre en gris/bleu sur un calque en Multiply laisse transparaître le
détail du dessous tout en l'assombrissant.
**Effet des réglages** : plus la couleur peinte est sombre, plus l'assombrissement est fort ;
peindre en blanc sur un calque Multiply n'a AUCUN effet (blanc = neutre en Multiply) — à
retenir pour éviter de « perdre » des coups de pinceau blancs sur ce mode.

### Darken
**Technique** : ne mélange pas les pixels ; compare couleur de base et couleur de mélange et
conserve la plus sombre des deux. Si les deux couleurs sont identiques, aucun changement.
**Usage** : utile pour superposer deux textures ou motifs sans que les zones claires de l'un
n'écrasent les détails sombres de l'autre — chaque pixel « gagne » selon qui est le plus
sombre.
**Effet des réglages** : contrairement à Multiply, il n'y a pas d'accumulation d'obscurité —
le résultat est toujours la plus sombre des deux couleurs source, jamais plus sombre que
cela.

### Shade
**Technique** : depuis Procreate 5.4, les anciens projets utilisant « Darken » ont été
basculés automatiquement vers « Shade », introduit pour assurer la parité de comportement
avec les autres logiciels de dessin numérique (comportement legacy conservé pour la
compatibilité de fichiers).
**Usage** : n'est normalement pas choisi activement par un nouvel artiste — il apparaît
surtout en ouvrant un ancien fichier Procreate d'avant la 5.4 qui utilisait Darken.
**Effet des réglages** : comportement visuel proche de Darken ; sa présence sert avant tout
à garantir que d'anciens fichiers s'affichent de façon identique après la mise à jour 5.4.

### Color Burn
**Technique** : imite l'outil de brûlage (burn) de la photographie argentique traditionnelle ;
augmente le contraste entre couleurs de base et de mélange, ce qui accentue la saturation des
tons moyens et réduit les hautes lumières. Produit généralement un résultat plus sombre que
Multiply.
**Usage** : à choisir plutôt que Multiply quand on veut un assombrissement plus contrasté et
plus saturé (ex. ombres dramatiques, ambiances de fin de journée) plutôt qu'un assombrissement
neutre.
**Effet des réglages** : l'intensité de l'assombrissement dépend fortement du contraste entre
les deux couleurs ; sur des couleurs proches, l'effet reste doux, sur des couleurs très
contrastées il devient rapidement extrême.

### Linear Burn
**Technique** : diminue la luminosité de la couleur de base en fonction de la valeur de la
couleur de mélange ; résultat plus sombre que Multiply mais moins saturé que Color Burn,
avec plus de contraste dans les tons sombres que les autres modes.
**Usage** : compromis entre Multiply (neutre) et Color Burn (saturé) — à essayer quand
Color Burn paraît trop violent mais que Multiply ne creuse pas assez les tons sombres.
**Effet des réglages** : l'assombrissement est linéaire (proportionnel), ce qui donne un
contrôle plus prévisible que Color Burn quand on ajuste ensuite l'opacité du calque.

### Darker Color
**Technique** : fonctionne comme Darken, mais au lieu d'examiner chaque canal RVB
individuellement, Darker Color prend un composite de l'ensemble des canaux RVB.
**Usage** : à privilégier sur Darken quand on veut éviter les artefacts de canal (une
couleur qui « gagne » sur un canal mais pas les autres, ce qui peut créer des teintes
inattendues avec Darken).
**Effet des réglages** : comparaison globale des couleurs plutôt que canal par canal — le
résultat garde une teinte plus cohérente que Darken sur des couleurs complexes.

### Lighten
**Technique** : ne mélange pas les pixels ; compare couleur de base et couleur de mélange et
conserve la plus claire des deux. Si les deux couleurs sont identiques, aucun changement.
**Usage** : équivalent « clair » de Darken — pratique pour ajouter des reflets ou des
particules lumineuses sur un calque sans que les zones sombres du dessous ne les atténuent.
**Effet des réglages** : le résultat est toujours la plus claire des deux couleurs source ;
peindre en noir sur un calque Lighten n'a aucun effet visible.

### Screen
**Technique** : produit différents degrés d'éclaircissement selon la luminosité du calque de
mélange. Blend Mode idéal pour éclaircir des images ou créer des hautes lumières.
**Usage** : l'équivalent « lumière » de Multiply — le choix par défaut pour peindre des
lueurs, halos ou reflets sur un calque séparé au-dessus d'un dessin déjà en place.
**Effet des réglages** : plus la couleur peinte est claire, plus l'éclaircissement est fort ;
peindre en noir sur un calque Screen n'a aucun effet (noir = neutre en Screen), symétrique du
comportement du blanc en Multiply.

### Color Dodge
**Technique** : basé sur l'outil éclaircissement (dodge) de la photographie argentique ;
crée un effet plus lumineux que Screen en réduisant le contraste entre couleurs de base et de
mélange, ce qui sature les tons moyens et « cramme » les hautes lumières.
**Usage** : à utiliser pour des effets de lumière intense et saturée (ex. source lumineuse
vive, effet néon) là où Screen resterait trop doux.
**Effet des réglages** : les hautes lumières partent facilement en blanc pur (« cramées ») —
à utiliser avec une opacité réduite si l'on veut garder du détail dans les zones les plus
claires.

### Add
**Technique** : à l'instar de Screen ou Color Dodge, produit un résultat encore plus marqué ;
examine l'information couleur de chaque canal et éclaircit la couleur de base en y ajoutant
la couleur de mélange.
**Usage** : le plus extrême des modes d'éclaircissement — réservé aux effets de lumière très
intenses (étincelles, énergie, feu) où même Color Dodge ne suffit pas.
**Effet des réglages** : l'addition peut très vite saturer à blanc ; l'opacité du calque
devient le principal levier de contrôle pour garder l'effet exploitable.

### Lighter Color
**Technique** : fonctionne comme Lighten, mais prend un composite de l'ensemble des canaux
RVB plutôt que d'examiner chaque canal individuellement.
**Usage** : à privilégier sur Lighten pour la même raison que Darker Color sur Darken —
évite les artefacts de teinte sur des couleurs complexes.
**Effet des réglages** : comparaison globale des couleurs, résultat de teinte plus cohérent
que Lighten sur des mélanges de couleurs variées.

### Overlay
**Technique** : combine Multiply et Screen ; éclaircit et assombrit à la fois en décalant les
tons moyens. Les couleurs de mélange sombres décalent les tons moyens vers le sombre, les
couleurs claires les décalent vers le clair.
**Usage** : très utilisé pour ajouter de la texture ou du grain sur un dessin déjà coloré
(ex. calque de texture papier en Overlay) car il renforce le contraste sans écraser
complètement ni les ombres ni les lumières existantes.
**Effet des réglages** : le point de bascule est le gris moyen (50 %) — au-dessus, ça
éclaircit ; en dessous, ça assombrit ; un gris exactement à 50 % n'a aucun effet, ce qui en
fait une bonne couleur « neutre » de départ pour peindre ombres et lumières sur le même
calque Overlay.

### Soft Light
**Technique** : version plus douce d'Overlay ; applique un assombrissement/éclaircissement
subtil basé sur les valeurs de luminance, sans le contraste marqué d'Overlay.
**Usage** : à choisir plutôt qu'Overlay quand on veut le même principe (éclaircir/assombrir
par un calque de valeurs) mais avec un rendu plus subtil, par exemple pour un léger effet
d'éclairage ambiant plutôt qu'un contraste dramatique.
**Effet des réglages** : même logique qu'Overlay (bascule autour du gris moyen) mais avec une
intensité globalement réduite, donc plus tolérante aux erreurs de valeur.

### Hard Light
**Technique** : combinaison de Multiply et Screen basée sur les valeurs de luminosité du
calque de mélange ; résultats plus intenses qu'Overlay/Soft Light. Comme pour tous les Blend
Modes, réduire l'opacité du calque adoucit le résultat.
**Usage** : à réserver pour des effets de lumière/ombre plus marqués qu'Overlay (ex. lumière
dure, contre-jour prononcé) ; à combiner presque systématiquement avec une opacité réduite
pour rester exploitable.
**Effet des réglages** : même bascule autour du gris moyen qu'Overlay, mais avec un contraste
nettement plus fort dans les deux directions (éclaircissement et assombrissement).

### Vivid Light
**Technique** : version extrême d'Overlay et Soft Light. Tout ce qui est plus sombre que 50 %
gris est assombri, tout ce qui est plus clair que 50 % gris est éclairci. Résultats très
marqués, souvent mieux exploités avec une opacité réduite.
**Usage** : pour des effets dramatiques de contraste extrême (ex. ambiance très stylisée) ;
quasiment jamais utilisé à 100 % d'opacité en pratique.
**Effet des réglages** : la bascule autour du gris moyen devient presque binaire (peu de
nuance dans les tons moyens) — l'opacité du calque est le seul levier réaliste pour doser
l'effet.

### Linear Light
**Technique** : combine les effets Dodge sur les pixels clairs avec les effets Burn sur les
pixels sombres ; résultats très marqués, également souvent mieux exploités avec une opacité
réduite.
**Usage** : variante de Vivid Light au rendu plus linéaire/prévisible ; à essayer en
alternative si Vivid Light produit des transitions trop abruptes.
**Effet des réglages** : comme Vivid Light, à combiner avec une opacité réduite ; le contrôle
fin passe presque entièrement par ce slider plutôt que par la couleur peinte elle-même.

### Pin Light
**Technique** : Blend Mode extrême qui applique simultanément Darken et Lighten, créant un
résultat par plaques avec suppression de tous les tons moyens.
**Usage** : réservé à des effets graphiques très stylisés (aplats contrastés, posterisation
partielle) plutôt qu'à un rendu pictural classique.
**Effet des réglages** : les tons moyens disparaissent presque entièrement du résultat — pas
un mode à utiliser pour un dégradé doux, mais pour un effet de plaques nettes.

### Hard Mix
**Technique** : Blend Mode extrême qui aplatit le détail ; résultat super plat et
super-saturé, presque postérisé, limité au blanc, au noir et aux six couleurs primaires
(rouge, vert, bleu, cyan, magenta, jaune). Les ajustements d'opacité permettent d'adoucir le
résultat.
**Usage** : effet graphique volontairement extrême (posterisation, pop art) ; jamais un choix
« par défaut », toujours un effet stylistique assumé.
**Effet des réglages** : le résultat est limité à 8 couleurs possibles par zone (blanc, noir,
+ 6 primaires) ; l'opacité est le seul moyen de nuancer cette limitation drastique.

### Difference
**Technique** : utilise la différence entre couleur de base et couleur de mélange pour
produire le résultat. Les pixels blancs inversent les couleurs du calque de base ; les pixels
noirs ne produisent aucun changement ; les gris foncés appliquent un léger assombrissement.
**Usage** : plus utilisé comme outil de VÉRIFICATION que comme effet final — comparer deux
calques presque identiques en Difference fait apparaître en clair uniquement les zones qui
diffèrent (technique de contrôle qualité).
**Effet des réglages** : peindre en blanc inverse complètement les couleurs dessous ; peindre
en noir est totalement neutre — les deux extrêmes sont à l'opposé de Multiply/Screen.

### Exclusion
**Technique** : fonctionne comme Difference sur les noirs et blancs, mais n'assombrit pas les
gris.
**Effet des réglages** : rendu plus doux et moins contrasté que Difference sur les zones de
gris intermédiaire, tout en gardant le même comportement extrême sur le noir et le blanc.
**Usage** : à choisir plutôt que Difference quand on veut un effet d'inversion partielle plus
doux, sans les zones grises assombries de Difference.

### Subtract
**Technique** : assombrit les couleurs de façon drastique en soustrayant la luminosité ; les
zones claires s'assombrissent le plus, les zones déjà sombres changent peu.
**Usage** : pour des effets d'assombrissement très marqués et directionnels, plus radical que
Multiply ou Color Burn.
**Effet des réglages** : l'effet est plus fort sur les zones CLAIRES du calque de base
(contre-intuitif par rapport à Multiply, plus uniforme) — à tester sur l'image réelle plutôt
que de le présumer.

### Divide
**Technique** : opposé de Subtract ; les couleurs sombres produisent des résultats plus
clairs, tandis que les zones déjà claires produisent peu de changement.
**Usage** : pour des effets d'éclaircissement ciblés sur les zones sombres d'un calque, sans
trop affecter les zones déjà claires.
**Effet des réglages** : symétrique de Subtract — l'effet est plus fort sur les zones SOMBRES
du calque de base.

### Hue
**Technique** : change les teintes d'un calque tout en conservant la saturation d'origine.
Mode pensé pour assurer la parité avec le Blend Mode « Hue » d'autres logiciels de dessin
numérique ; peut produire des changements de luminosité et de légères différences par rapport
au Blend Mode Color.
**Usage** : pour changer la couleur dominante d'un élément sans toucher à son intensité de
saturation ni à ses valeurs de lumière/ombre déjà peintes.
**Effet des réglages** : seule la teinte change ; si le résultat paraît trop terne ou trop
vif par rapport à l'attendu, c'est le signe qu'il vaut mieux basculer sur Color (qui ajoute
aussi la saturation du calque de mélange).

### Saturation
**Technique** : préserve la luminosité et la teinte du calque de base tout en adoptant la
saturation du calque de mélange.
**Usage** : pour désaturer ou sursaturer une zone précise (peindre en gris = désature, peindre
en couleur vive = sursature) sans changer ni la teinte ni les valeurs de lumière déjà en
place.
**Effet des réglages** : peindre avec une couleur totalement désaturée (gris) rend la zone
en dessous grise tout en conservant ses valeurs de lumière — technique rapide pour un effet
noir et blanc localisé.

### Color
**Technique** : préserve la luminosité du calque de base tout en adoptant la teinte et la
saturation du calque de mélange. Idéal pour coloriser des images monochromes (ex. : un
portrait entièrement ombré en niveaux de gris, recoloré en pleine couleur via un calque Color
par-dessus).
**Usage** : workflow de colorisation classique — dessiner et ombrer entièrement en niveaux de
gris sur un calque, puis peindre les couleurs sur un calque Color par-dessus ; les valeurs
d'ombre/lumière du gris restent visibles à travers la couleur.
**Effet des réglages** : combine Hue ET Saturation en un seul mode ; c'est le choix par
défaut pour de la colorisation, Hue seul ou Saturation seul étant réservés à des ajustements
plus ciblés.

### Luminosity
**Technique** : préserve la teinte et la saturation du calque de base tout en adoptant la
luminosité du calque de mélange.
**Usage** : opposé fonctionnel de Color — pour appliquer les VALEURS (lumière/ombre) d'un
calque à la couleur d'un autre, sans changer sa teinte ni sa saturation ; utile pour transférer
un éclairage peint séparément sur un dessin déjà coloré.
**Effet des réglages** : seule la luminosité du calque de mélange compte ; sa couleur propre
est totalement ignorée dans le résultat final.

**Visuel (les 27 Blend Modes ci-dessus)** : chaque mode est une entrée textuelle de la liste
déroulante du Blend Modes Menu ; l'aperçu s'applique en temps réel sur le calque au survol.
Aucune icône distincte par mode, seul le nom textuel les différencie.
**Images (les 27 Blend Modes ci-dessus)** :
docs/procreate-handbook/photos/layers/layers-blend/01-layers-blend.png (liste déroulante)

---

## Mask — https://help.procreate.com/procreate/handbook/layers/layers-mask

Résumé : « Procreate offers various ways to modify certain areas of content without affecting
others. This gives you the freedom to work fast and experiment with confidence. »

### Layer Lock (dans le contexte Masking)
**Technique** : protège un calque de toute édition. Swipe droite-à-gauche sur un calque ou un
Layer Group, puis tap Lock. Verrouiller un Group verrouille tous les calques qu'il contient ;
déverrouiller un seul calque d'un Group déverrouille l'ensemble du Group. Un calque/Group
verrouillé ne peut être ni édité, ni déplacé, ni coupé, ni collé, ni transformé, ni supprimé —
protection totale. Déverrouillage : swipe droite-à-gauche puis Unlock.
**Visuel** : petit symbole de cadenas à côté du nom du calque ou du Group verrouillé.
**Usage** : à activer sur un calque jugé fini pour éviter tout geste accidentel pendant qu'on
travaille sur les calques voisins.
**Effet des réglages** : bascule binaire, protection totale ou nulle — pas de niveau
intermédiaire (pour une protection partielle du CONTENU seulement, voir Alpha Lock ci-dessous).
**Images** : docs/procreate-handbook/photos/layers/layers-organize/10-layers-organize.png

### Alpha Lock (détail Mask)
**Technique** : active l'Alpha Lock sur un calque = seuls les pixels déjà existants sur ce
calque peuvent être modifiés ; impossible d'en créer de nouveaux (les zones transparentes
restent intouchables). Permet de bloquer une silhouette puis d'ajouter librement couleur et
détail sans risquer de peindre en dehors. Activation : Layer Options > Alpha Lock, ou swipe
gauche-à-droite à deux doigts (raccourci instantané). Pour retoucher un bord ou étendre la
forme alpha : désactiver temporairement l'Alpha Lock, faire la modification, puis
réactiver.
**Visuel** : fond en damier dans la vignette des calques à Alpha Lock actif.
**Usage** : la technique la plus rapide des trois protections (avec Layer Lock et Mask) —
séquence type : peindre une silhouette, Alpha Lock, peindre librement dessus sans jamais
déborder, désactiver temporairement seulement pour agrandir la forme.
**Effet des réglages** : contrairement à Layer Lock (protection totale), l'Alpha Lock
n'empêche que la CRÉATION de nouveaux pixels — le contenu déjà présent reste librement
modifiable (recolorable, dégradable) en surface.
**Images** : docs/procreate-handbook/photos/layers/layers-options/01-layers-options.png

### Layer Mask — Create
**Technique** : tap sur le calque Primary pour ouvrir Layer Options, puis tap Mask ; le
nouveau masque apparaît attaché juste au-dessus du calque sélectionné.
**Visuel** : ligne « Mask » distincte, rattachée visuellement au calque parent.
**Usage** : à créer dès qu'on veut pouvoir cacher/révéler du contenu de façon réversible,
plutôt que de gommer directement dans le calque (destructif). Comparé à l'Alpha Lock : le
Mask agit sur la VISIBILITÉ du calque, l'Alpha Lock agit sur où l'on peut PEINDRE.
**Effet des réglages** : aucun paramètre à la création ; le masque démarre entièrement blanc
(tout révélé) par défaut.
**Images** : docs/procreate-handbook/photos/layers/layers-options/04-layers-options.jpg

### Layer Mask — Edit
**Technique** : édition à la Gomme ou en peignant en niveaux de gris. Gommer ou peindre en
noir masque des parties du calque parent ; peindre en blanc en révèle ; les gris
intermédiaires modulent l'opacité locale. Quand un Layer Mask est sélectionné comme Primary,
le Color Panel ignore automatiquement la teinte pour garantir qu'on peint toujours en niveaux
de gris sur le masque.
**Visuel** : Color Panel contraint au gris quand le masque est actif ; pas d'indicateur
graphique additionnel.
**Usage** : sélectionner le Mask comme Primary, puis peindre au pinceau doux en gris clair
pour une transition douce (ex. estomper un bord de calque), ou en noir plein pour cacher
complètement une zone d'un coup de gomme.
**Effet des réglages** : le niveau de gris exact détermine l'opacité de révélation en continu
— noir pur = 0 % visible, blanc pur = 100 % visible, gris à 50 % = calque parent à moitié
transparent à cet endroit.
**Images** : docs/procreate-handbook/photos/layers/layers-options/05-layers-options.png

### Layer Mask — Select
**Technique** : sélectionner le Layer Mask ou son calque parent comme Primary détermine
l'action possible : Mask sélectionné = édition via Erase/Paint sur le masque ; calque parent
sélectionné = modification du contenu sous le masque. Sélectionner l'un des deux sélectionne
automatiquement l'autre en Secondary, permettant de les Transformer ensemble ; pour les
transformer indépendamment, désélectionner l'autre élément au préalable.
**Usage** : réflexe à vérifier avant de peindre — regarder lequel des deux (calque ou masque)
est actuellement Primary, car le résultat visuel d'un coup de pinceau est radicalement
différent selon le cas (couleur vs masquage).
**Visuel** : surbrillance bleu vif (Primary) / bleu foncé (Secondary) répartie entre le
calque et son masque.
**Effet des réglages** : la sélection Primary/Secondary automatique permet de transformer les
deux ensemble par défaut ; désélectionner explicitement l'un des deux pour un contrôle
indépendant.
**Images** : (aucune image dédiée)

### Layer Mask — Move
**Technique** : tap-and-hold sur le Layer Mask ou son calque parent décroche les deux
ensembles ; les faire glisser ailleurs dans le panneau. Le masque reste attaché à son parent
tant qu'on ne le fusionne pas (Merge) ou qu'on ne le supprime pas.
**Visuel** : geste de drag standard, les deux lignes (calque + masque) se déplacent
ensemble.
**Usage** : pour réordonner un ensemble calque+masque dans la pile sans jamais risquer de les
séparer accidentellement — contrairement à un Clipping Mask, ils bougent toujours en bloc.
**Effet des réglages** : aucun paramètre ; l'attache calque/masque est permanente tant qu'on
ne la rompt pas explicitement (Merge ou Delete du masque).
**Images** : (aucune image dédiée)

### Layer Mask — Delete
**Technique** : comme tout calque normal, swipe gauche sur un Layer Mask révèle les boutons
Lock ou Delete. Particularité : le Layer Mask n'a pas de bouton Duplicate propre — dupliquer
un calque masqué duplique automatiquement le calque ET son masque ensemble.
**Visuel** : boutons révélés par swipe, identiques à un calque normal (moins Duplicate).
**Usage** : à utiliser quand le masquage n'est plus nécessaire (ex. la zone révélée finale est
validée) — swipe puis Delete retire le masque sans toucher au contenu du calque parent
dessous.
**Effet des réglages** : suppression du masque uniquement ; le calque parent retrouve sa
visibilité pleine (comme si le masque avait toujours été blanc).
**Images** : (aucune image dédiée)

### Clipping Mask — mécanique générale (page Mask)
**Technique** : un Clipping Mask actif « écrête » le calque actif au calque immédiatement en
dessous ; la forme et la transparence du calque parent (en dessous) déterminent ce qui reste
visible du calque écrêté (au-dessus). Cas limite : si le calque sélectionné est déjà le plus
bas de la pile, l'option Clipping Mask est indisponible.
**Visuel** : geste tap illustré, ligne du calque marquée comme écrêtée.
**Usage** : voir la comparaison détaillée Mask vs Clipping Mask vs Alpha Lock en page Options
(entrée Clipping Mask) — en résumé, à choisir quand on veut un effet séparé et déplaçable
plutôt qu'attaché en permanence (Layer Mask) ou limité au même calque (Alpha Lock).
**Effet des réglages** : pas de valeur graduelle — écrêtage total selon la forme du calque en
dessous ; pas de dégradé propre au Clipping Mask lui-même (celui-ci vient de l'opacité du
calque parent).
**Images** : docs/procreate-handbook/photos/layers/layers-organize/10-layers-organize.png

### Clipping Mask — Create
**Technique** : tap sur le calque Primary pour ouvrir Layer Options, puis tap Clipping Mask ;
le calque sélectionné devient un Clipping Mask écrêté au calque immédiatement en dessous
(même restriction : indisponible si le calque est déjà tout en bas).
**Visuel** : entrée de menu, résultat visible par l'écrêtage immédiat du rendu.
**Usage** : créer d'abord le calque de base (ex. la silhouette d'un personnage), puis créer un
nouveau calque au-dessus et le transformer en Clipping Mask pour y peindre ombres/lumières/
texture sans jamais déborder de la silhouette.
**Effet des réglages** : aucun paramètre au moment de la création ; l'effet d'écrêtage
s'applique immédiatement et intégralement.
**Images** : (aucune image dédiée sur cette sous-étape)

### Clipping Mask — Transform
**Technique** : utiliser l'outil Transform sur le calque parent (en dessous) pour déplacer,
mettre à l'échelle ou déformer son contenu, ce qui change dynamiquement quelles parties du
calque écrêté (au-dessus) restent visibles.
**Visuel** : nodes de Transform standard sur le calque parent.
**Usage** : pour ajuster la zone d'effet d'un Clipping Mask sans avoir à repeindre le contenu
du calque écrêté lui-même — déformer le calque parent suffit à changer ce qui est révélé.
**Effet des réglages** : le résultat visible du Clipping Mask suit en temps réel toute
transformation appliquée au calque parent, sans action directe sur le Clipping Mask lui-même.
**Images** : (aucune image dédiée)

### Clipping Mask — Adjust
**Technique** : appliquer des Adjustments (ex. Gaussian Blur, Liquify) sur le calque écrêté
pour rejouer couleur, texture et effets de son contenu, toujours contraint par la forme du
calque parent.
**Usage** : pour affiner un effet déjà en place (ex. flouter légèrement une texture peinte en
Clipping Mask) sans jamais risquer de déborder du calque parent, puisque l'écrêtage reste
actif pendant l'Adjustment.
**Effet des réglages** : l'Adjustment choisi s'applique normalement au contenu du calque
écrêté, mais son résultat visible reste toujours borné par la forme du calque parent.
**Visuel** : (aucune image dédiée)
**Images** : (aucune)

### Clipping Mask — Move
**Technique** : contrairement au Layer Mask (attaché en permanence à son parent), un Clipping
Mask est indépendant et se déplace comme un calque normal. Déplacer son ordre dans la pile
l'écrête automatiquement au nouveau calque situé juste en dessous. Le déplacer tout en bas de
la pile désactive la fonction Clipping Mask ; le redescendre sous un autre calque la
réactive.
**Visuel** : (aucune image dédiée)
**Usage** : pour réutiliser un même Clipping Mask (ex. une texture) sur un AUTRE calque en le
faisant simplement glisser au-dessus de ce nouveau calque dans la pile.
**Effet des réglages** : chaque déplacement change automatiquement le calque de référence
(celui juste en dessous) sans besoin de reconfigurer l'écrêtage manuellement.
**Images** : (aucune)

### Clipping Mask — Lock, Duplicate, Delete
**Technique** : toutes les actions et options de calque standard s'appliquent aux Clipping
Masks. Swipe gauche sur un Clipping Mask révèle Lock, Duplicate et Delete.
**Visuel** : boutons révélés par swipe, identiques à un calque normal.
**Usage** : Duplicate est pratique pour appliquer le même effet de Clipping Mask (ex. une
texture) sur plusieurs calques de base à la fois — dupliquer puis déplacer chaque copie
au-dessus d'un calque différent.
**Effet des réglages** : identique au comportement standard de ces 3 actions sur un calque
normal (voir page Organize), simplement appliqué à un calque de type Clipping Mask.
**Images** : (aucune image dédiée)

### Clipping Mask — Deactivate
**Technique** : tap pour ouvrir Layer Options, puis tap à nouveau sur le bouton Clipping Mask
pour basculer (toggle) l'état écrêté du calque, sans le supprimer.
**Visuel** : entrée de menu à l'état togglé (coché/décoché).
**Usage** : pour comparer rapidement le rendu avec/sans écrêtage (ex. juger si l'effet de
texture déborde joliment ou non) sans perdre le travail déjà fait sur ce calque.
**Effet des réglages** : bascule réversible ; désactiver révèle tout le contenu du calque
sans contrainte de forme, réactiver restaure l'écrêtage au calque du dessous.
**Images** : (aucune image dédiée)

---

## Share — https://help.procreate.com/procreate/handbook/layers/layers-share

Résumé : « Share your layers as bulk-exported individual images or multi-page PDF documents.
Maybe you'd prefer to export out as a simple looping animation. Procreate makes your
artworks more versatile than ever before. »

### Drag and Drop Export (calque)
**Technique** : décrocher un calque (tap-and-hold) et le glisser vers un emplacement
compatible = l'exporte comme image, sans quitter le canevas (autre œuvre Procreate, autre
app, emplacements de partage Apple comme iCloud ou dossiers Files). Export en lot : décrocher
un premier calque puis tap sur d'autres pour les ajouter à la pile, puis glisser-déposer
l'ensemble comme un seul calque.
**Visuel** : geste de drag-and-drop natif, aucun panneau dédié.
**Usage** : pour exporter vite un seul calque sans passer par le menu Share complet — pratique
en Split View avec une autre app ouverte à côté, glisser directement le calque dedans.
**Effet des réglages** : aucun réglage de format ; l'export utilise le format image par
défaut du système (déterminé par la destination du drop).
**Images** : docs/procreate-handbook/photos/layers/layers-share/01-layers-share.png

### Share Layers (menu)
**Technique** : Actions > Share, section « Share Layers » du menu Share, listant tous les
formats d'export multi-calques. Règle commune à tous les formats : seuls les calques visibles
sont exportés ; activer Solo Visibility (appui long sur une case) n'affecte pas l'export — ce
sont tous les calques visibles AVANT l'activation du solo qui sont exportés.
**Visuel** : section dédiée du menu Share, sous les formats d'image simple.
**Usage** : avant d'exporter, vérifier que TOUS les calques voulus sont bien cochés visibles
(et pas simplement isolés via Solo) — piège fréquent, l'export en Solo n'exporte pas
uniquement le calque solo mais tous ceux visibles avant son activation.
**Effet des réglages** : le format choisi ensuite détermine l'effet exact (voir formats
ci-dessous) ; cette section ne fait que filtrer quels calques participent à l'export.
**Images** : docs/procreate-handbook/photos/layers/layers-share/01-layers-share.png

### PDF (Share Layers)
**Technique** : Actions > Share > PDF, puis choix de qualité Good/Better/Best, puis
destination du fichier. Chaque calque devient une page du PDF ; le calque du bas devient la
première page, celui du haut la dernière.
**Visuel** : sélecteur de qualité à 3 options, puis picker de destination système.
**Usage** : idéal pour partager un dossier de storyboard ou un carnet de croquis où chaque
calque représente une page distincte à lire dans l'ordre.
**Effet des réglages** : la qualité choisie (Good/Better/Best) module la compression/
résolution de chaque page ; Best = fichier plus lourd mais plus fidèle, Good = fichier plus
léger mais compressé.
**Images** : (aucune image dédiée à ce sous-format)

### PNG Files (Share Layers)
**Technique** : Actions > Share > PNG Files, puis destination du fichier ; export en lot de
tous les calques visibles en fichiers PNG séparés. Nommage automatique : nom de l'œuvre +
numéro séquentiel (ex. « Masterpiece-1 », « Masterpiece-2 »...). Le calque du bas devient le
premier fichier.
**Visuel** : picker de destination système uniquement, pas d'interface de réglage dédiée.
**Usage** : pour récupérer chaque calque comme fichier séparé prêt à l'emploi (ex. import
dans un logiciel de montage ou d'animation externe qui a besoin de PNG individuels plutôt
que d'un PSD).
**Effet des réglages** : aucun réglage de qualité ni de résolution ; export brut à la
résolution native du canevas, un PNG (avec transparence) par calque visible.
**Images** : (aucune image dédiée à ce sous-format)

### Animated GIF (Share Layers)
**Technique** : Actions > Share > Animated GIF ouvre une interface dédiée. Choix Max
Resolution (meilleure qualité, fichier plus lourd) ou Web Ready (qualité réduite, fichier
plus léger) ; les GIF animés bouclent (loop) par défaut. Chaque calque devient une frame, le
calque du bas apparaît en premier. Slider Frames per second pour la vitesse ; options
additionnelles : dithering, palette de couleurs par frame, fond transparent (toggle
Transparent Background avec seuil Alpha réglable via slider une fois activé). Export : bouton
Export en haut à droite ; Cancel pour revenir au canevas sans exporter.
**Visuel** : interface plein écran dédiée avec preview live de l'animation.
**Usage** : détourne le système de calques pour créer une animation image par image sans
utiliser l'Animation Assist dédié — chaque calque empilé devient une frame simplement en
exportant en GIF. Voir aussi la page Animation Share pour le même export depuis l'interface
Animation Assist proprement dite.
**Effet des réglages** : Max Resolution vs Web Ready = arbitrage qualité/poids ; le FPS
détermine la vitesse de lecture (plus haut = plus fluide mais lecture plus rapide) ;
Dithering réduit les artefacts de bandes de couleur sur les dégradés au prix d'un léger
bruit ; palette par frame optimise la qualité couleur de chaque frame individuellement (plus
lourd) ; le seuil Alpha du fond transparent règle la sensibilité de la découpe transparente.
**Images** : docs/procreate-handbook/photos/layers/layers-share/03-layers-share.png

### Animated PNG (Share Layers)
**Technique** : Actions > Share > Animated PNG. Mêmes options Max Resolution/Web Ready et
boucle par défaut que le GIF. Qualité visuelle supérieure au GIF, mais support pas encore
universel (mise en garde officielle). Chaque calque devient une frame (bas = premier) ; slider
Frames per second ; option fond transparent (sans réglage de seuil documenté, contrairement au
GIF). Export/Cancel identiques.
**Visuel** : même interface type que Animated GIF, options réduites.
**Usage** : à choisir plutôt que GIF quand la fidélité couleur prime sur la compatibilité
(ex. partage vers une plateforme qui supporte l'APNG) ; à éviter si le fichier est destiné à
un contexte qui n'affiche que des GIF classiques.
**Effet des réglages** : le fond transparent est ici en tout-ou-rien (pas de seuil réglable),
contrairement au GIF ; qualité couleur généralement supérieure au GIF à résolution égale, au
prix d'un fichier plus lourd (voir comparatif chiffré en page Animation Share).
**Images** : (aucune image dédiée à ce sous-format sur cette page — voir page Animation Share
pour une capture)

### Animated MP4 (Share Layers)
**Technique** : Actions > Share > Animated MP4. Fonctionnalité proche des GIF/PNG animés,
mais encodage JPEG par frame : pas de fond transparent possible. Fichier généralement plus
léger. Mêmes options Max Resolution/Web Ready, boucle par défaut, slider Frames per second.
**Visuel** : même interface type, sans toggle fond transparent.
**Usage** : le choix par défaut pour partager une animation sur les réseaux sociaux ou par
message, où le poids du fichier compte plus que la transparence.
**Effet des réglages** : nettement plus léger que GIF/PNG à qualité équivalente (voir
comparatif chiffré en page Animation Share) ; l'absence de fond transparent est définitive
pour ce format, aucun réglage ne peut la contourner.
**Images** : (aucune image dédiée à ce sous-format sur cette page)

### Animated HEVC (Share Layers)
**Technique** : Actions > Share > Animated HEVC. Fonctionnalité proche des MP4 animés, mais
peut avoir un fond transparent (contrairement au MP4). Fichier généralement plus léger. Mêmes
options Max Resolution/Web Ready, boucle par défaut, slider Frames per second, toggle
Transparent Background.
**Visuel** : même interface type, avec toggle fond transparent.
**Usage** : à choisir plutôt que le MP4 quand on veut un fichier léger ET un fond transparent
— seul format de la liste à combiner ces deux avantages ; à vérifier la compatibilité HEVC de
la destination avant de l'envoyer (format moins universel que le MP4).
**Effet des réglages** : mêmes leviers Max Resolution/Web Ready/FPS que le MP4, plus le
toggle Transparent Background propre au HEVC ; poids de fichier comparable au MP4 dans les
exemples observés, malgré la capacité de transparence en plus.
**Images** : (aucune image dédiée à ce sous-format sur cette page)

---

## Text — https://help.procreate.com/procreate/handbook/text

Page de sommaire. Résumé officiel : « Craft and refine typography with precision controls for
type design, styling, and attributes. Import your favorite fonts in a variety of ways,
including simple drag and drop. » Renvoie vers 3 sous-pages : Interface and Basics, Edit
Style, Fonts (détaillées ci-dessous). Aucune image sur cette page.

---

## Interface and Basics — https://help.procreate.com/procreate/handbook/text/text-interface

Résumé : « Add Text, and access all the typography tools you need in one versatile panel. »

### Text Basics
**Technique** : le contenu Texte s'ajoute et s'édite en format vectoriel net. La boîte de
Texte (bounding box) se déplace et se redimensionne ; conversion possible en graphisme raster
pour l'ajouter définitivement à l'œuvre.
**Visuel** : (description générale, pas de capture propre)
**Images** : docs/procreate-handbook/photos/text/text-interface/01-text-interface.png

### Add Text
**Technique** : Actions > Add > Add Text. Fait apparaître une bounding box contenant le mot
« Text » sur le canevas, dans la couleur actuellement sélectionnée, avec la police par défaut
de Procreate : Helvetica Neue.
**Visuel** : bounding box centrée à l'ajout, texte placeholder « Text » déjà en surbrillance
pour saisie immédiate.
**Images** : docs/procreate-handbook/photos/actions/actions-interface/02-actions-interface.png

### Edit Text
**Technique** : le mot « Text » est pré-surligné et prêt à être retapé dès l'ajout. Saisie via
clavier iOS classique, ou Scribble à l'Apple Pencil. La boîte de Texte s'agrandit
automatiquement pour s'adapter au contenu qui change. Double-tap sur le texte = ouvre le Text
Entry Companion (aligner, sélectionner, couper/copier/coller, choisir le style de police).
Tap sur le nom de la police dans le Text Entry Companion (ou sur « Edit Style »/« Aa » en haut
à droite du clavier) = ouvre l'Edit Style Panel (page dédiée).
**Visuel** : Text Entry Companion = barre contextuelle compacte au-dessus du texte sélectionné.
**Images** : docs/procreate-handbook/photos/text/text-interface/03-text-interface.png

### Move Text
**Technique** : glisser la bounding box active pour déplacer le texte sur le canevas. Tant
que le Texte reste en mode vectoriel (voir ci-dessous), il peut déborder hors du bord du
canevas sans être rogné.
**Visuel** : bounding box mobile par drag standard.
**Images** : docs/procreate-handbook/photos/text/text-interface/04-text-interface.png

### Resize Text Box
**Technique** : glisser les nodes bleus de part et d'autre de la bounding box pour
l'élargir/la rétrécir. Redimensionner la boîte ne change QUE la forme du conteneur, jamais la
taille ou la forme du texte lui-même. Cas limite : si la boîte devient plus étroite que le
texte qu'elle contient, le texte se répartit automatiquement sur plusieurs lignes.
**Visuel** : nodes bleus aux extrémités latérales de la bounding box.
**Images** : docs/procreate-handbook/photos/text/text-interface/05-text-interface.png

### Vector Text vs Raster Text
**Technique** : le Texte vectoriel reste net à tout niveau de zoom (mise à l'échelle sans
perte) et reste retapable/redimensionnable sans perte de qualité. Certains outils Procreate
exigent une rasterisation préalable du Texte (le transforme en données pixel manipulables :
peinture, déformation, fusion...). Capacités par mode :
- **Vector Text** uniquement : retaper le contenu, changer police/style/espacement/alignement,
  ajouter soulignement/contour/capitalisation.
- **Vector OU Raster Text** : déplacer le texte, Transformations uniformes, changer
  l'opacité, ajouter Clipping Masks et Layer Masks, grouper le texte avec d'autres calques.
- **Raster Text** uniquement : utiliser n'importe quel autre outil Procreate dessus, y compris
  Selections, Transformations, Adjustments et Merging.
Dans le panneau Layers, un calque de Texte vectoriel affiche un « A » dans sa vignette, et le
nom du calque se met à jour automatiquement pour refléter le contenu du Texte (ce nommage
automatique peut être surchargé via Layer Options > Rename).
**Visuel** : lettre « A » visible dans la vignette du calque tant que le Texte reste vectoriel.
**Images** : docs/procreate-handbook/photos/text/text-interface/06-text-interface.png

### Rasterize (Texte)
**Technique** : tap sur le calque de Texte dans le panneau Layers ouvre Layer Options, tap
Rasterize convertit définitivement le Texte vectoriel en pixels.
**Visuel** : action irréversible depuis Layer Options (pas de retour à l'état vectoriel après
rasterisation, hors Undo immédiat).
**Images** : (aucune image dédiée à cette étape précise)

---

## Edit Style — https://help.procreate.com/procreate/handbook/text/text-edit

Résumé : « Preview fonts in real-time, adjust kerning, tracking, baseline, and other
typographical settings. Make edits with a series of intuitive sliders and controls. »

### Edit Style Panel (accès)
**Technique** : ajouter du Texte, double-tap dessus pour ouvrir le Text Entry Companion, puis
tap sur le nom de la police pour ouvrir l'Edit Style Panel. Se ferme en tapant en dehors du
texte ou en commençant à éditer un autre calque. Réouverture possible à tout moment par le
même chemin. Le panneau contrôle 4 groupes : Font, Style, Design, Attributes.
**Visuel** : panneau overlay avec 4 sections empilées.
**Images** : docs/procreate-handbook/photos/text/text-edit/01-text-edit.png

### Font (liste)
**Technique** : défiler la liste des polices installées ; chaque entrée de la liste sert
elle-même d'aperçu visuel (le nom de la police est rendu dans cette police). Tap sur une
police = l'applique immédiatement au Texte sélectionné.
**Visuel** : liste scrollable, chaque ligne typographiée dans sa propre police.
**Images** : docs/procreate-handbook/photos/text/text-edit/01-text-edit.png

### Style (variantes)
**Technique** : certaines polices proposent plusieurs largeurs/styles (regular, italic, bold,
et parfois ultralight/thin/black...). Tap sur une police dans la liste Font affiche ses
variantes disponibles dans la section Style ; tap sur une variante l'applique.
**Visuel** : sous-section liée dynamiquement au choix de police.
**Images** : (aucune image dédiée à cette sous-section)

### Design — Size / Kerning / Tracking / Leading / Baseline / Opacity
**Technique** : 6 sliders de réglage typographique :
- **Size** : taille du texte (aperçu temps réel).
- **Kerning** : espacement entre paires de lettres individuelles ; placer le curseur texte
  entre deux lettres pour voir l'effet précisément.
- **Tracking** : espacement uniforme sur tout un bloc de texte ; sélectionner un mot ou bloc
  pour en voir l'effet.
- **Leading** : espacement vertical entre les lignes d'un bloc de texte.
- **Baseline** : position de la ligne invisible sur laquelle repose le texte dans sa boîte.
- **Opacity** : transparence du texte.
**Visuel** : 6 sliders empilés dans la section Design.
**Images** : docs/procreate-handbook/photos/text/text-edit/03-text-edit.png

### Attributes — Alignment
**Technique** : 4 boutons du haut de la section Attributes règlent l'alignement de paragraphe :
gauche, centré, droite, justifié.
**Visuel** : rangée de 4 icônes d'alignement.
**Images** : docs/procreate-handbook/photos/text/text-edit/03-text-edit.png

### Attributes — Underline / Outline / Orientation
**Technique** : 3 toggles combinables et activables simultanément :
- **Underline** : ajoute un trait de soulignement sous le texte.
- **Outline** : convertit une police pleine en version contourée (outline seul).
- **Orientation** : bascule le texte entre orientation horizontale et verticale.
**Visuel** : 3 boutons/toggles au centre de la section Attributes.
**Images** : docs/procreate-handbook/photos/text/text-edit/03-text-edit.png

### Attributes — Capitalization
**Technique** : toggle en bas de section qui force la capitalisation complète du texte,
indépendamment de la casse d'origine saisie. Désactiver le toggle restaure la casse
d'origine.
**Visuel** : toggle isolé en bas de la section Attributes.
**Images** : docs/procreate-handbook/photos/text/text-edit/03-text-edit.png

### Done / Cancel (Edit Style)
**Technique** : tap Done applique tous les changements effectués dans le panneau ; tap
Cancel annule l'ensemble des changements de la session d'édition.
**Visuel** : deux boutons en pied ou en tête du panneau Edit Style.
**Images** : (aucune image dédiée)

---

## Fonts — https://help.procreate.com/procreate/handbook/text/text-fonts

Résumé : « Explore the range of default Procreate fonts and iOS system fonts. Or, use your
own favorite typefaces with easy import and drag-and-drop options. »

### Procreate Fonts (préinstallées)
**Technique** : 26 polices par défaut, disponibles sous licence open-source, utilisables en
projets personnels ET commerciaux. Liste complète (avec couverture linguistique le cas
échéant) : Anton, Galgo, RL Madena, Sora, Space Grotesk, Azeret Mono, TroubleSide, Chillside,
SS Soapy Hands, Bold Pixels, Player Sans Mono, Dot Gothic 16, Tecnica, Smiley Sans (chinois
simplifié, latin, cyrillique, grec, kana), Alkalami (arabe), Mirza (arabe), Rubik (arabe),
Alkatra (hindi), Poppins (hindi + latin), Teko (hindi), Kazuki Reiwa (japonais), KN Yuanmo SC
(chinois simplifié), Yusei Magic (japonais), Zen Antique (japonais), Daruma Drop One
(hiragana + katakana uniquement), Pridi (thaï).
**Visuel** : liste simple, chaque entrée dans son propre rendu typographique (Font list).
**Images** : docs/procreate-handbook/photos/text/text-fonts/01-text-fonts.png

### iOS System Fonts
**Technique** : accès à la quasi-totalité des polices installées sur l'iPad — près d'une
centaine par défaut, allant du ludique au professionnel (cursive, capitales, manuscrites,
bâton). Le nombre exact varie selon la version d'iOS de l'appareil.
**Visuel** : intégrées à la même Font list que les polices Procreate, sans distinction
visuelle de catégorie documentée.
**Images** : (aucune image dédiée)

### Browse Fonts
**Technique** : ajouter du Texte, ouvrir l'Edit Text panel, parcourir la Font list (classée
par ordre alphabétique) ; chaque nom de police est rendu dans sa propre police pour aperçu
immédiat. Tap sur une police l'applique au Texte sélectionné.
**Visuel** : liste alphabétique scrollable.
**Images** : docs/procreate-handbook/photos/text/text-fonts/01-text-fonts.png

### Import Fonts (vue d'ensemble)
**Technique** : import possible via l'interface Procreate elle-même, AirDrop, l'app Files, le
drag-and-drop, ou en import en lot. Formats supportés : TTC, TTF, OTF. Cas limite documenté :
une police téléchargée en ZIP doit être décompressée avant import.
**Visuel** : (vue d'ensemble textuelle, détails par méthode ci-dessous)
**Images** : (aucune image dédiée à cette sous-section globale)

### Import Fonts — Edit Text interface
**Technique** : Actions > Add > Add Text, éditer le texte puis Edit Style > Import Font ;
navigation dans l'app Files jusqu'au dossier contenant la police, tap pour l'importer ; elle
apparaît alors dans la Fonts list de Procreate.
**Visuel** : bouton « Import Font » dans le panneau Edit Style.
**Images** : (aucune image dédiée à cette méthode précise)

### Import Fonts — Drag and Drop
**Technique** : ouvrir l'app Files en Split View sur l'iPad, naviguer jusqu'au dossier de
polices, glisser-déposer la police choisie depuis Files vers Procreate ; elle apparaît dans
la Fonts list.
**Visuel** : geste de drag-and-drop inter-apps en Split View.
**Images** : (aucune image dédiée)

### Import Fonts — Files App
**Technique** : ouvrir l'app Files, naviguer jusqu'au dossier de polices, tap-and-hold sur la
police choisie, puis avec un autre doigt : On My iPad → Procreate → Fonts (c'est le dossier où
Procreate stocke toutes les polices importées) ; déposer la police dedans pour l'installer.
Suppression : retirer la police de ce même dossier.
**Visuel** : geste multi-doigts (un doigt maintient la police, l'autre navigue dans
l'arborescence Files).
**Images** : (aucune image dédiée)

### Import Fonts — AirDrop
**Technique** : AirDrop actif sur ordinateur ET iPad. Sur l'ordinateur, ouvrir le Finder,
naviguer jusqu'aux fichiers de police, sélectionner un ou plusieurs fichiers, clic droit >
Share > AirDrop, choisir l'iPad dans la liste. Un popup apparaît sur l'iPad pour choisir
l'app d'ouverture — sélectionner Procreate. La police apparaît immédiatement dans la section
Font de l'interface Edit Text.
**Visuel** : popup système « Open with... » côté iPad.
**Images** : docs/procreate-handbook/photos/text/text-fonts/03-text-fonts.jpg

### Using Alternative Font Characters
**Technique** : pour utiliser des glyphes alternatifs d'une police importée personnalisée, il
peut être nécessaire d'installer une app tierce permettant de visualiser tous les caractères
(et variantes) disponibles pour cette police ; localiser le caractère alternatif, le copier,
puis le coller dans le champ de texte de Procreate. Sur Mac, l'app native Font Book permet
aussi d'accéder et copier les caractères alternatifs. Avertissement officiel : installer un
logiciel tiers se fait aux risques de l'utilisateur, prudence recommandée.
**Visuel** : (pas de capture, procédure hors app Procreate)
**Images** : (aucune image dédiée)

---

## Drawing Guides and Assistance — https://help.procreate.com/procreate/handbook/guides

Page de sommaire. Résumé officiel : « Procreate's array of Drawing Guides and assistive
tools frees you to focus on the big picture. Use handy Drawing Assist, Perspective,
Symmetry, and the instant perfection of QuickShape. » Renvoie vers 7 sous-pages : Create, 2D
Grid, Isometric Guide, Perspective Guide, Symmetry Guide, Drawing Assist, QuickShape
(détaillées ci-dessous). Aucune image sur cette page.

---

## Create — https://help.procreate.com/procreate/handbook/guides/guide-create

Résumé : « Create a wide array of Drawing Guides to help you build the structure of your
artwork. Activate a guide, choose the functions you need, and tweak how it looks. »

### Activate (Drawing Guide)
**Technique** : tap sur l'icône clé à molette (wrench, haut gauche) ouvre le menu Actions ;
tap Canvas, puis bascule le switch Drawing Guide. Activation possible aussi depuis le panneau
Layers : tap simple sur le calque Primary pour ouvrir Layer Options, puis tap Drawing Assist.
Répéter le même geste pour désactiver.
**Visuel** : toggle switch dans Actions > Canvas.
**Images** : docs/procreate-handbook/photos/drawing-guides/guide-create/01-guide-create.jpg

### Default Settings (Drawing Guide)
**Technique** : la première utilisation d'un Drawing Guide sur un canevas donné bascule par
défaut sur le mode 2D Grid. Si un Drawing Guide a déjà été utilisé sur ce canevas, Procreate
se souvient des réglages précédents et les réapplique par défaut.
**Visuel** : (comportement système, pas de capture dédiée)
**Images** : (aucune image dédiée)

### Drawing Guides Screen (accès)
**Technique** : Actions → Canvas, tap Edit Drawing Guide ouvre l'écran Drawing Guides, qui
zoome automatiquement pour afficher l'œuvre entière (pour visualiser l'effet complet du
guide choisi). Les guides servent de repères visuels seuls, ou peuvent être combinés à
Drawing Assist pour aligner automatiquement les traits dans la direction des lignes du guide.
**Visuel** : plein écran dédié, zoom automatique sur le cadre complet du canevas.
**Images** : docs/procreate-handbook/photos/drawing-guides/guide-create/01-guide-create.jpg

### Drawing Guides Interface — Cancel
**Technique** : bouton Cancel = annule les modifications en cours et retourne au canevas sans
appliquer les changements.
**Visuel** : bouton dans la barre d'outils de l'écran Drawing Guides.
**Images** : docs/procreate-handbook/photos/drawing-guides/guide-create/03-guide-create.jpg

### Drawing Guides Interface — Done
**Technique** : bouton Done = valide les modifications en cours et retourne au canevas avec
le guide appliqué.
**Visuel** : bouton dans la barre d'outils de l'écran Drawing Guides.
**Images** : docs/procreate-handbook/photos/drawing-guides/guide-create/03-guide-create.jpg

### Drawing Guides Interface — Color
**Technique** : réglage de la couleur des lignes du guide, via une barre de teinte.
**Visuel** : barre de teinte (hue bar) en haut de l'écran Drawing Guides.
**Images** : docs/procreate-handbook/photos/drawing-guides/guide-create/03-guide-create.jpg

### Drawing Guides Interface — Modes
**Technique** : accès aux 4 modes de guide : 2D Grid, Isometric, Perspective, Symmetry
(chacun détaillé sur sa propre page).
**Visuel** : boutons de sélection de mode sous le canevas.
**Images** : docs/procreate-handbook/photos/drawing-guides/guide-create/03-guide-create.jpg

### Drawing Guides Interface — Opacity
**Technique** : réglage de l'opacité des lignes de la grille (slider, plage non chiffrée
explicitement dans le texte source, mais décrite ailleurs comme allant de invisible à opaque).
**Visuel** : slider dans la barre d'outils de l'écran Drawing Guides.
**Images** : docs/procreate-handbook/photos/drawing-guides/guide-create/03-guide-create.jpg

### Drawing Guides Interface — Thickness
**Technique** : réglage de l'épaisseur des lignes de la grille (slider, plage décrite comme
allant d'invisible à marquée/« noticeable »).
**Visuel** : slider dans la barre d'outils de l'écran Drawing Guides.
**Images** : docs/procreate-handbook/photos/drawing-guides/guide-create/03-guide-create.jpg

### Drawing Guides Interface — Grid Size
**Technique** : réglage de la taille de la grille 2D ou Isometric ; ajustable via slider, ou
en tapant directement sur la valeur numérique affichée pour saisir une taille de grille
exacte.
**Visuel** : slider + lecture numérique éditable.
**Images** : docs/procreate-handbook/photos/drawing-guides/guide-create/03-guide-create.jpg

### Drawing Guides Interface — Assisted Drawing Toggle
**Technique** : active/désactive Drawing Assist directement depuis l'écran Drawing Guides
(toggle).
**Visuel** : toggle dans la barre d'outils de l'écran Drawing Guides.
**Images** : docs/procreate-handbook/photos/drawing-guides/guide-create/03-guide-create.jpg

### Choose a Drawing Guide (4 types)
**Technique** : boutons sous le canevas pour choisir entre 4 types de guide, chacun pensé
pour un usage différent :
- **2D Grid** : grille carrée pour construire des formes plates.
- **Isometric** : grille triangulaire pour construire des formes 3D sans raccourci de
  perspective (foreshortening) ; idéal pour les illustrations techniques.
- **Perspective** : guide en forme d'étoile avec points de fuite, pour construire des formes 3D
  en perspective à un, deux ou trois points ; idéal pour paysages urbains, décors de bande
  dessinée, etc.
- **Symmetry** : guide conçu pour fonctionner avec Drawing Assist et réfléchir les traits ;
  fonctionne horizontalement, verticalement, en quadrant ou de façon radiale ; idéal pour
  formes réfléchies, motifs en mosaïque, images kaléidoscopiques.
**Visuel** : 4 boutons de sélection de mode, sous le canevas de l'écran Drawing Guides.
**Images** : docs/procreate-handbook/photos/drawing-guides/guide-create/03-guide-create.jpg

---

## 2D Grid — https://help.procreate.com/procreate/handbook/guides/guides-2D

Résumé : « 2D Grids keep your work in proportion. This squared grid is ideal for building
two-dimensional shapes. And, with Drawing Assist on, 2D Grids help keep your strokes
aligned. »

### Position (nœud bleu Positional)
**Technique** : glisser le nœud bleu Positional déplace l'ensemble de la grille sur le
canevas. Reset disponible : tap sur un des deux nœuds (Positional ou Rotational), puis tap
Reset pour revenir à la position par défaut.
**Visuel** : nœud bleu superposé au centre/point de contrôle de la grille.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-2d/01-guides-2d.jpg

### Rotation (nœud vert Rotational)
**Technique** : glisser le nœud vert Rotational fait pivoter les lignes de la grille autour
du point de contrôle. Même mécanisme de Reset que le nœud Positional.
**Visuel** : nœud vert distinct du nœud bleu Positional.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-2d/01-guides-2d.jpg

### Appearance — Color (2D Grid)
**Technique** : ajuster la couleur des lignes du guide via la barre de teinte en haut de
l'écran Drawing Guides.
**Visuel** : barre de teinte.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-2d/01-guides-2d.jpg

### Appearance — Opacity (2D Grid)
**Technique** : ajuste la transparence des lignes du guide, d'invisible à opaque.
**Visuel** : slider dédié.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-2d/01-guides-2d.jpg

### Appearance — Thickness (2D Grid)
**Technique** : ajuste l'épaisseur des lignes du guide, d'invisible à marquée.
**Visuel** : slider dédié.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-2d/01-guides-2d.jpg

### Appearance — Grid Size (2D Grid)
**Technique** : ajuste l'échelle de la grille (slider).
**Visuel** : slider dédié.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-2d/01-guides-2d.jpg

### Appearance — Drawing Assist (2D Grid)
**Technique** : ajuste automatiquement les traits pour suivre la direction des lignes de la
grille (toggle, voir aussi page Drawing Assist dédiée).
**Visuel** : toggle dédié.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-2d/01-guides-2d.jpg

### Cancel or Commit (2D Grid)
**Technique** : Cancel = retour au canevas sans changement ; Done = valide les changements.
**Visuel** : deux boutons dans la barre d'outils.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-2d/01-guides-2d.jpg

---

## Isometric Guide — https://help.procreate.com/procreate/handbook/guides/guides-isometric

Résumé : « Isometric Guides give you the power to add a third dimension to your creations.
This is ideal for engineering, architecture, and other technical graphics. »

### Position et Rotation (Isometric)
**Technique** : identique au 2D Grid — nœud bleu Positional déplace toute la grille, nœud
vert Rotational la fait pivoter. Reset via tap sur un nœud puis Reset.
**Visuel** : mêmes nœuds bleu/vert que le 2D Grid, appliqués à une grille triangulaire.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-isometric/01-guides-isometric.jpg

### Appearance (Isometric)
**Technique** : mêmes 5 réglages que le 2D Grid — Color (barre de teinte), Opacity
(invisible → opaque), Thickness (invisible → marquée), Grid Size (échelle), Drawing Assist
(toggle d'alignement automatique des traits).
**Visuel** : mêmes contrôles que 2D Grid, appliqués au rendu triangulaire isométrique.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-isometric/01-guides-isometric.jpg

### Cancel or Commit (Isometric)
**Technique** : Cancel = retour sans changement ; Done = valide.
**Visuel** : mêmes boutons que les autres écrans Drawing Guides.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-isometric/01-guides-isometric.jpg

---

## Perspective Guide — https://help.procreate.com/procreate/handbook/guides/guides-perspective

Résumé : « Perspective Guides offer adjustable vanishing points. Use these to construct
realistic objects and backgrounds in your artwork. »

### Position and Rotation (Perspective)
**Technique** : glisser les nœuds bleus et la ligne d'horizon pour ajuster la position et
l'angle exacts des lignes de la grille.
**Visuel** : nœuds bleus + ligne d'horizon distincte, manipulables séparément.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-perspective/01-guides-perspective.jpg

### Add Vanishing Points
**Technique** : tap n'importe où sur l'écran = crée un point de fuite. Jusqu'à 3 points de
fuite simultanés possibles, permettant une perspective à un, deux ou trois points. Glisser les
nœuds individuels pour ajuster le guide.
**Visuel** : points de fuite matérialisés par des nœuds sur le canevas.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-perspective/03-guides-perspective.jpg

### One-Point Perspective
**Technique** : forme la plus simple de perspective (dite aussi perspective parallèle) ;
toutes les surfaces faisant face au spectateur apparaissent dans leur forme réelle, sans
distorsion — lignes verticales et horizontales parallèles aux bords du canevas et à la ligne
d'horizon de l'œuvre. Seules les surfaces s'éloignant/se rapprochant du spectateur sont
déformées, convergeant vers un unique point de fuite (le « one point »).
**Visuel** : 1 point de fuite actif sur l'écran Drawing Guides.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-perspective/04-guides-perspective.jpg

### Two-Point Perspective
**Technique** : perspective angulaire où seules les lignes verticales restent parallèles ;
toutes les lignes horizontales convergent vers l'un des deux points sur la ligne d'horizon.
Résultat plus réaliste que la perspective à un point, mais moins de profondeur qu'à trois
points.
**Visuel** : 2 points de fuite actifs.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-perspective/05-guides-perspective.jpg

### Three-Point Perspective
**Technique** : forme la plus complexe mais la plus réaliste ; toutes les lignes convergent
vers l'un des trois points de fuite, imitant la façon dont l'œil perçoit le monde réel
(objets qui s'éloignent sur chaque axe). Donne une profondeur, largeur et hauteur crédibles
aux structures de l'œuvre.
**Visuel** : 3 points de fuite actifs.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-perspective/06-guides-perspective.jpg

### Remove Vanishing Points
**Technique** : tap sur un point de fuite, puis tap Delete pour le retirer.
**Visuel** : popup/bouton Delete contextuel au point sélectionné.
**Images** : (aucune image dédiée à cette action précise)

### Appearance — Color (Perspective)
**Technique** : ajuste la couleur des lignes du guide via la barre de teinte en haut de
l'écran.
**Visuel** : barre de teinte.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-perspective/01-guides-perspective.jpg

### Appearance — Thickness (Perspective)
**Technique** : ajuste l'épaisseur des lignes du guide, d'invisible à marquée.
**Visuel** : slider dédié.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-perspective/01-guides-perspective.jpg

### Appearance — Opacity (Perspective)
**Technique** : ajuste la transparence des lignes du guide, d'invisible à opaque.
**Visuel** : slider dédié.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-perspective/01-guides-perspective.jpg

### Appearance — Assisted Drawing (Perspective)
**Technique** : Drawing Assist ajuste automatiquement les traits pour suivre la direction des
lignes du guide de perspective.
**Visuel** : toggle dédié.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-perspective/01-guides-perspective.jpg

### Cancel or Commit (Perspective)
**Technique** : Cancel = retour sans changement ; Done = valide.
**Visuel** : mêmes boutons que les autres écrans Drawing Guides.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-perspective/01-guides-perspective.jpg

---

## Symmetry Guide — https://help.procreate.com/procreate/handbook/guides/guides-symmetry

Résumé : « Symmetry guides mirror your art across multiple planes for mind-bending
effects. »

### Ouverture par défaut (Symmetry)
**Technique** : à la première ouverture du mode Symmetry, le guide Vertical Symmetry est
affiché par défaut.
**Visuel** : ligne verticale médiane par défaut sur le canevas.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-symmetry/01-guides-symmetry.jpg

### Position and Rotation (Symmetry) — Blue Node
**Technique** : le nœud bleu Positional déplace l'ensemble de la grille sur le canevas.
**Visuel** : nœud bleu de contrôle.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-symmetry/03-guides-symmetry.jpg

### Position and Rotation (Symmetry) — Green Node
**Technique** : le nœud vert Rotational fait pivoter les lignes de la grille. Reset via tap
sur un nœud puis Reset (identique aux autres guides).
**Visuel** : nœud vert de contrôle.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-symmetry/03-guides-symmetry.jpg

### Vertical Symmetry
**Technique** : place une ligne guide verticale au milieu du canevas ; tout ce qui est
dessiné d'un côté est reproduit en temps réel de l'autre côté. Le guide peut être déplacé et
pivoté pour un résultat miroir en biais.
**Visuel** : ligne verticale traversant le canevas.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-symmetry/04-guides-symmetry.jpg

### Horizontal Symmetry
**Technique** : place une ligne guide horizontale au milieu du canevas ; ce qui est dessiné
en haut est reproduit en temps réel en bas, et vice versa. Déplaçable et pivotable pour un
résultat en biais.
**Visuel** : ligne horizontale traversant le canevas.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-symmetry/05-guides-symmetry.jpg

### Quadrant Symmetry
**Technique** : divise le canevas en quadrants via une ligne horizontale ET une ligne
verticale ; ce qui est dessiné dans un quadrant est reproduit en temps réel dans les trois
autres.
**Visuel** : croix (lignes H+V) divisant le canevas en 4.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-symmetry/06-guides-symmetry.jpg

### Radial Symmetry
**Technique** : divise le canevas en 8 segments via des lignes horizontale, verticale et
diagonales ; ce qui est dessiné dans un segment est reproduit en temps réel dans les 7 autres.
**Visuel** : étoile à 8 branches divisant le canevas.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-symmetry/07-guides-symmetry.jpg

### Mirrored vs Rotational
**Technique** : par défaut, les nouveaux guides Symmetry utilisent le mode Mirror Symmetry
(réfléchit ET retourne les traits de part et d'autre de la ligne). Le mode Rotational
Symmetry réfléchit ET fait pivoter le trait — la reproduction est essentiellement retournée
horizontalement ET verticalement en même temps. Bascule via le toggle Rotational Symmetry.
**Visuel** : toggle dédié entre les deux comportements.
**Images** : (aucune image dédiée à ce toggle précis)

### Drawing Guide Appearance — Color (Symmetry)
**Technique** : ajuste la couleur des lignes via la barre de teinte en haut de l'écran.
**Visuel** : barre de teinte.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-symmetry/01-guides-symmetry.jpg

### Drawing Guide Appearance — Opacity (Symmetry)
**Technique** : ajuste la transparence des lignes, d'invisible à opaque.
**Visuel** : slider dédié.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-symmetry/01-guides-symmetry.jpg

### Drawing Guide Appearance — Thickness (Symmetry)
**Technique** : ajuste l'épaisseur des lignes, d'invisible à marquée.
**Visuel** : slider dédié.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-symmetry/01-guides-symmetry.jpg

### Drawing Guide Appearance — Assisted Drawing (Symmetry)
**Technique** : Drawing Assist ajuste automatiquement les traits pour suivre la direction du
guide. Particularité : en mode Symmetry, Drawing Assist est activé par défaut (contrairement
aux autres types de guide où il faut l'activer manuellement).
**Visuel** : toggle dédié, coché par défaut en mode Symmetry.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-symmetry/01-guides-symmetry.jpg

### Cancel or Commit (Symmetry)
**Technique** : Cancel = retour sans changement ; Done = valide les changements.
**Visuel** : deux boutons distincts dans la barre d'outils.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-symmetry/01-guides-symmetry.jpg

---

## Drawing Assist — https://help.procreate.com/procreate/handbook/guides/guides-drawing-assist

Résumé : « Create technically accurate drawings while Procreate does the heavy lifting.
Drawing Assist matches your strokes to the Drawing Guide you've chosen so your work flows
faster. »

### Activate via Drawing Guides screen
**Technique** : sur l'écran Drawing Guides, basculer le toggle Assisted Drawing = l'active sur
le calque Primary. Une fois actif, un tag « Assisted » apparaît sur ce calque dans le panneau
Layers. Particularité : configurer un guide Symmetry active Drawing Assist par défaut.
**Visuel** : tag « Assisted » visible sur la ligne du calque concerné, dans le panneau Layers.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-drawing-assist/01-guides-drawing-assist.jpg

### Activate via Layer Options menu
**Technique** : tap une fois sur le calque Primary ouvre Layer Options, tap Drawing Assist
bascule l'état. Activer Drawing Assist depuis ce menu réactive automatiquement le dernier
Drawing Guide utilisé sur le canevas courant, avec tous ses réglages précédents mémorisés.
**Visuel** : entrée de menu dans Layer Options.
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-drawing-assist/03-guides-drawing-assist.jpg

### Draw Freehand
**Technique** : pour dessiner à main levée sans contrainte, désactiver Drawing Assist, ou
dessiner sur un calque normal au-dessus/en dessous du calque Assisted. Note officielle :
même avec Drawing Assist actif, on n'est pas obligé de rester sur les lignes du guide — elles
ne sont là que pour aider, on peut dessiner n'importe où sur le canevas, sur une ligne guide
ou non.
**Visuel** : (comportement, pas de capture dédiée)
**Images** : docs/procreate-handbook/photos/drawing-guides/guides-drawing-assist/05-guides-drawing-assist.jpg

### Settings (Drawing Assist)
**Technique** : réglages fins via Actions → Prefs → Gesture Controls → Assisted Drawing,
permettant de configurer de nombreux raccourcis tactiles et Pencil pour intégrer Drawing
Assist au workflow.
**Visuel** : (pas de capture dédiée, renvoi vers Gesture Controls)
**Images** : (aucune image dédiée)

---

## QuickShape — https://help.procreate.com/procreate/handbook/guides/quickshape

Résumé : « QuickShape snaps hand-drawn lines and shapes into perfect forms in the blink of an
eye. »

### Create QuickShape
**Technique** : dessiner une ligne ou une forme à main levée et maintenir le doigt/stylet sur
le canevas sans le relâcher ; après un court instant, QuickShape se déclenche automatiquement
et le trait « s'accroche » (snap) en une forme parfaite : ligne, arc, poly-ligne, ellipse,
triangle ou quadrilatère.
**Visuel** : transformation en temps réel du tracé brut en forme géométrique nette.
**Images** : docs/procreate-handbook/photos/drawing-guides/quickshape/01-quickshape.jpg

### Snap to Perfect Form
**Technique** : si la forme créée est inégale (ex. rectangle pas tout à fait carré), maintenir
le tracé et poser un second doigt sur le canevas = force la forme vers sa version parfaite
(un rectangle devient un carré, un ovale devient un cercle, un triangle inégal devient
équilatéral).
**Visuel** : geste à deux doigts (un qui maintient, un qui déclenche le snap).
**Images** : docs/procreate-handbook/photos/drawing-guides/quickshape/03-quickshape.jpg

### Scale and Rotate (QuickShape)
**Technique** : sans relâcher le doigt du canevas après la création de la forme, glisser pour
ajuster son échelle et sa rotation.
**Visuel** : manipulation directe par drag continu, sans relâchement du contact.
**Images** : docs/procreate-handbook/photos/drawing-guides/quickshape/04-quickshape.jpg

### Magnetic Rotate
**Technique** : pour une rotation par incréments précis, maintenir un second doigt sur le
canevas tout en glissant la forme ; permet une rotation par incréments de 15 degrés.
**Visuel** : geste à deux doigts, rotation magnétique par paliers.
**Images** : docs/procreate-handbook/photos/drawing-guides/quickshape/04-quickshape.jpg

### Edit QuickShape (accès)
**Technique** : au relâchement de la forme, un bouton « Edit Shape » apparaît dans la barre de
notification en haut du canevas. Pour ignorer l'édition, continuer à peindre ou tap n'importe
où pour faire disparaître le bouton. Tap sur Edit Shape entre en mode QuickShape Edit.
**Visuel** : bouton temporaire dans la barre de notification supérieure.
**Images** : docs/procreate-handbook/photos/drawing-guides/quickshape/06-quickshape.jpg

### Edit Shape (options contextuelles)
**Technique** : en mode Edit Shape, les options disponibles dépendent du type de forme
initiale ; elles apparaissent comme des boutons dans la barre de notification.
**Visuel** : boutons contextuels variables selon le type de forme.
**Images** : docs/procreate-handbook/photos/drawing-guides/quickshape/06-quickshape.jpg

### Transform (Edit Shape)
**Technique** : en mode Edit Shape, des nodes de transformation apparaissent sur la forme pour
un contrôle précis. Glisser un node ajuste cette partie précise de la forme. Glisser la forme
elle-même (entre les nodes) la met à l'échelle de façon uniforme.
**Visuel** : nodes de contrôle disposés sur le contour de la forme.
**Images** : docs/procreate-handbook/photos/drawing-guides/quickshape/07-quickshape.jpg

### Commit (QuickShape)
**Technique** : tap n'importe où sur le canevas pour sortir du mode Edit Shape et valider la
forme définitivement.
**Visuel** : (pas de capture dédiée à cette validation)
**Images** : (aucune image dédiée)

### Settings (QuickShape)
**Technique** : réglages fins via Actions → Prefs → Gesture Controls → QuickShape, permettant
de configurer de nombreux raccourcis tactiles et Pencil pour intégrer QuickShape au workflow.
**Visuel** : (pas de capture dédiée, renvoi vers Gesture Controls)
**Images** : (aucune image dédiée)

---

## Page Assist — https://help.procreate.com/procreate/handbook/page-assist

Page de sommaire. Résumé officiel : « Turn Procreate into a sketchbook on the go. Perfect for
creating storyboards, comics, books, or ideation. Read and edit PDFs by focusing on a single
page, or quickly flick through to where you need to be. » Renvoie vers 3 sous-pages :
Interface, Options, Organize (détaillées ci-dessous). Aucune image sur cette page.

---

## Interface — https://help.procreate.com/procreate/handbook/page-assist/interface

Résumé : « Page Assist takes all the features of Procreate and lets you use them in a clean
multi-page interface. »

### Activate — Actions Menu (Page Assist)
**Technique** : dans une œuvre, tap sur l'icône clé à molette (haut gauche) ouvre le menu
Actions ; tap Canvas, puis bascule le toggle Page Assist. Si l'œuvre ouverte comporte déjà
plusieurs calques au moment de l'activation, ces calques deviennent automatiquement des
pages individuelles. Répéter le geste pour désactiver Page Assist.
**Visuel** : toggle switch dans Actions > Canvas.
**Images** : docs/procreate-handbook/photos/page-assist/interface/01-interface.jpg

### Activate — PDF (import)
**Technique** : importer un unique PDF dans Procreate active automatiquement Page Assist,
selon 3 méthodes d'import :
- **AirDrop** : recevoir un PDF via AirDrop depuis un autre appareil Apple ouvre le panneau
  « Open with... » sur l'iPad ; sélectionner Procreate dans la liste des apps importe le
  fichier dans la Gallery. Si l'import se fait depuis la Gallery et qu'il s'agit d'un seul
  PDF, le fichier s'ouvre automatiquement en Page Assist.
- **Import from Files** : tap Import dans le menu Gallery (haut droit) ouvre l'app Files ;
  naviguer jusqu'au PDF stocké et tap dessus pour l'importer. Même comportement d'ouverture
  automatique en Page Assist si import unique depuis la Gallery.
- **Drag and Drop from Files** : maintenir un PDF dans Files pour le décrocher, le glisser
  dans Procreate. Même comportement d'ouverture automatique en Page Assist si import unique
  depuis la Gallery. Cas limite documenté : importer plusieurs PDF simultanément ne les ouvre
  pas automatiquement (ils sont simplement enregistrés dans la Gallery) ; de même, aucune
  ouverture automatique si une œuvre Procreate est déjà ouverte au moment de l'import.
**Visuel** : panneau système « Open with... » (AirDrop), interface Files native (Import,
Drag and Drop).
**Images** : docs/procreate-handbook/photos/actions/actions-interface/02-actions-interface.png

### Page Assist Screen — Canvas
**Technique** : à l'invocation de Page Assist, l'écran zoome pour afficher l'œuvre entière ;
tous les calques existants deviennent des pages dans la Timeline. Le canevas affiche la page
actuellement sélectionnée ; dessiner/peindre affecte uniquement cette page sélectionnée dans
la Timeline.
**Visuel** : zoom automatique sur l'ensemble du document au moment de l'activation.
**Images** : docs/procreate-handbook/photos/page-assist/interface/03-interface.jpg

### Page Assist Screen — Timeline
**Technique** : représente chaque page du document sous forme de vignette. Fonctionne comme le
panneau Layers mais tourné à l'horizontale : le calque le plus bas du panneau Layers devient
la page la plus à gauche de la Timeline (ordre chronologique de gauche à droite). Navigation :
tap sur une vignette pour y sauter, glisser la Timeline pour la faire défiler, ou la « flicker »
(mouvement rapide) pour un défilement rapide. La page actuellement sélectionnée est toujours
soulignée en bleu.
**Visuel** : bande de vignettes horizontale en bas de l'écran, page active soulignée en bleu.
**Images** : docs/procreate-handbook/photos/page-assist/interface/04-interface.jpg

### New Page
**Technique** : bouton New Page, disponible à tout moment, ajoute une page vierge à droite de
la page actuelle dans la Timeline.
**Visuel** : bouton dans la barre d'outils de la Timeline.
**Images** : docs/procreate-handbook/photos/page-assist/interface/04-interface.jpg

### Layers (dans Page Assist)
**Technique** : le panneau Layers fonctionne différemment en Page Assist : comme la Timeline,
il affiche chaque page du document sous forme de vignette (calque le plus bas = page la plus
à gauche de la Timeline, mais listé de bas en haut par ordre chronologique dans le panneau).
Ajouter un nouveau calque dans le panneau Layers ajoute simultanément une nouvelle page dans
la Timeline.
**Visuel** : panneau Layers réinterprété comme une liste de pages, synchronisé avec la
Timeline.
**Images** : docs/procreate-handbook/photos/page-assist/interface/05-interface.jpg

### QuickMenu — Page Assist (bouton)
**Technique** : option de QuickMenu qui assigne un bouton pour activer/désactiver Page Assist.
**Visuel** : bouton QuickMenu configurable.
**Images** : docs/procreate-handbook/photos/page-assist/interface/06-interface.jpg

### QuickMenu — Next Page
**Technique** : option de QuickMenu qui assigne un bouton pour avancer d'une page dans la
Timeline. Cas limite : sur la dernière page à droite de la Timeline, utiliser Next Page crée
automatiquement une nouvelle page vierge plutôt que de ne rien faire.
**Visuel** : bouton QuickMenu configurable.
**Images** : docs/procreate-handbook/photos/page-assist/interface/06-interface.jpg

### QuickMenu — Previous Page
**Technique** : option de QuickMenu qui assigne un bouton pour reculer d'une page dans la
Timeline.
**Visuel** : bouton QuickMenu configurable.
**Images** : docs/procreate-handbook/photos/page-assist/interface/06-interface.jpg

---

## Options — https://help.procreate.com/procreate/handbook/page-assist/options

Résumé : « Access and adjust options for individual pages of your Page Assist documents. »

### Page Options (accès)
**Technique** : tap sur une page dans la Timeline la sélectionne ; un second tap sur cette
même page ouvre le menu Page Options.
**Visuel** : menu contextuel ancré à la page sélectionnée.
**Images** : docs/procreate-handbook/photos/page-assist/options/01-options.jpg

### Duplicate (page)
**Technique** : dans Page Options, tap Duplicate crée une copie de la page sélectionnée,
positionnée juste à côté d'elle dans la Timeline. Annulable par tap à deux doigts (Undo).
**Visuel** : entrée de menu dans Page Options.
**Images** : docs/procreate-handbook/photos/page-assist/options/01-options.jpg

### Delete (page)
**Technique** : dans Page Options, tap Delete retire la page sélectionnée. Annulable par tap
à deux doigts (Undo).
**Visuel** : entrée de menu dans Page Options.
**Images** : docs/procreate-handbook/photos/page-assist/options/01-options.jpg

### Background Page
**Technique** : verrouille une page comme fond permanent, sous-jacent à toutes les autres
pages du document Page Assist. Dans la Timeline, tap sur la page la plus à gauche pour ouvrir
Page Options, puis bascule le toggle Background. Contraintes : seule la page la plus à gauche
peut être désignée Background ; une seule page Background possible à la fois ; toute page
créée par la suite apparaît à droite de la page Background et ne peut jamais passer devant
elle dans l'ordre ; leur contenu chevauche toujours celui de la page Background. Dans le
panneau Layers, la page Background est verrouillée en position la plus basse (ne peut pas
être glissée au-dessus d'autres calques). Répéter le tap sur le toggle pour revenir à une
page normale.
**Visuel** : toggle Background dans Page Options, disponible uniquement sur la page la plus à
gauche.
**Images** : docs/procreate-handbook/photos/page-assist/options/02-options.jpg

---

## Organize — https://help.procreate.com/procreate/handbook/page-assist/organize

Résumé : « Reorganize pages wherever you like, or Group to create pages with multiple
layers. »

### Move Pages — Timeline
**Technique** : tap-and-hold sur une page dans la Timeline pour la décrocher, puis glisser
horizontalement (gauche/droite) vers la position souhaitée.
**Visuel** : geste de drag horizontal dans la bande de la Timeline.
**Images** : docs/procreate-handbook/photos/page-assist/organize/01-organize.jpg

### Move Pages — Layers
**Technique** : tap-and-hold sur une page dans le panneau Layers pour la décrocher, puis
glisser verticalement (haut/bas) vers la position souhaitée (équivalent vertical du
déplacement dans la Timeline).
**Visuel** : geste de drag vertical dans le panneau Layers.
**Images** : docs/procreate-handbook/photos/page-assist/organize/03-organize.jpg

### Layered Pages — Create
**Technique** : sélectionner plusieurs calques (voir Select Layers, section Organize de
Layers), le bouton Group apparaît en haut à droite du panneau Layers ; tap dessus rassemble
les calques sélectionnés dans un Group. Ce Group est nommé « New Group » par défaut et
apparaît comme une seule page dans la Timeline. Renommage : tap sur le Group ouvre Layer
Options, puis tap Rename.
**Visuel** : bouton Group contextuel, apparu lors d'une multi-sélection.
**Images** : docs/procreate-handbook/photos/page-assist/organize/04-organize.jpg

### Layered Pages — View
**Technique** : une flèche à droite du Group permet de l'étendre ou de le replier à tout
moment. L'organisation des calques et groupes en Page Assist suit exactement le même
comportement qu'une œuvre Procreate standard (voir page Organize de Layers).
**Visuel** : flèche/chevron d'expansion sur la ligne du Group.
**Images** : docs/procreate-handbook/photos/page-assist/organize/05-organize.jpg

---

## Animation — https://help.procreate.com/procreate/handbook/animation

Page de sommaire. Résumé officiel : « Animation Assist offers a simple, but robust interface
aimed at animators. It comes with essential features like onion skinning, instant playback
plus a visual Timeline. Animation Assist offers the ability to swiftly edit and manage
individual frames and the animation as a whole. Share your moving art with the world in a
variety of formats. » Renvoie vers 4 sous-pages : Interface and Basics, Options, Settings,
Share (détaillées ci-dessous). Aucune image sur cette page. Section absente du relevé de
juillet — intégralement collectée pour la première fois dans ce document (15 images neuves,
consignées dans `docs/procreate-handbook/referentiel/images-3.csv`).

---

## Interface and Basics — https://help.procreate.com/procreate/handbook/animation/animation-interface

Résumé : « Master animation with professional motion graphics tools in a clean and simple
interface. »

### Activate (Animation Assist)
**Technique** : tap sur l'icône clé à molette (haut gauche) ouvre le menu Actions ; tap
Canvas, puis bascule le toggle Animation Assist. Répéter le même geste pour quitter
l'interface Animation Assist.
**Visuel** : toggle switch dans Actions > Canvas, en bleu quand actif ; le panneau Actions
liste aussi Page Assist et Drawing Guide juste en dessous.
**Images** : docs/procreate-handbook/photos/animation/animation-interface/01-animation-interface.jpg

### Animation Assist Screen
**Technique** : à l'invocation d'Animation Assist, l'écran zoome automatiquement pour
afficher l'œuvre entière (voir toute l'animation d'un coup). Tous les calques existants de
l'œuvre deviennent des frames dans la Timeline. L'Onion skinning est activé par défaut à la
première ouverture.
**Visuel** : zoom automatique sur le document complet ; Timeline de vignettes affichée en bas
de l'écran, avec les boutons Play, Settings et Add Frame.
**Images** : docs/procreate-handbook/photos/animation/animation-interface/02-animation-interface.jpg

### Canvas (Animation Assist)
**Technique** : le canevas affiche la frame d'animation actuellement sélectionnée à pleine
opacité. Dessiner/peindre affecte uniquement la frame sélectionnée dans la Timeline.
**Visuel** : rendu plein écran classique, Timeline en overlay bas d'écran.
**Images** : docs/procreate-handbook/photos/animation/animation-interface/01-animation-interface.jpg

### Timeline (Animation Assist)
**Technique** : représente chaque calque ou groupe de calques comme une frame d'animation, en
vignettes. Fonctionne comme le panneau Layers tourné à l'horizontale : le calque le plus bas
du panneau Layers devient la frame la plus à gauche de la Timeline (ordre chronologique de
gauche à droite). Navigation : tap sur une frame pour y sauter, glisser la Timeline pour la
faire défiler, la « flicker » pour un défilement rapide. La frame actuellement sélectionnée
est toujours soulignée en bleu. Astuce officielle (Pro Tip) : pour regrouper plusieurs objets
dans une seule frame d'animation, utiliser des calques groupés — un Group est traité comme
UNE seule frame dans la Timeline (voir section Organize de Layers pour grouper des calques).
**Visuel** : bande de vignettes horizontale en bas de l'écran, frame active soulignée en
bleu.
**Images** : docs/procreate-handbook/photos/animation/animation-interface/02-animation-interface.jpg

### Play/Pause
**Technique** : la lecture en direct (live playback) permet de prévisualiser l'animation sans
interrompre le flux de travail. Tap sur Play démarre la lecture ; on peut l'arrêter en
tapant sur le canevas, sur la Timeline, ou en tapant sur Pause.
**Visuel** : bouton « Play » en bas à gauche de la Timeline (devient Pause pendant la
lecture).
**Images** : docs/procreate-handbook/photos/animation/animation-interface/01-animation-interface.jpg

### Add Frame
**Technique** : tap sur Add Frame à tout moment ajoute une frame vierge juste à côté de la
frame courante dans la Timeline.
**Visuel** : bouton « Add Frame » en bas à droite de la Timeline.
**Images** : docs/procreate-handbook/photos/animation/animation-interface/01-animation-interface.jpg

### Frame Options (accès)
**Technique** : tap sur n'importe quelle frame de la Timeline ouvre le menu Frame Options
(spécifique à cette frame — détaillé en page Options), proposant Duplicate, Delete, et
ajustement de la Hold Duration.
**Visuel** : popup contextuel ancré au-dessus de la frame sélectionnée.
**Images** : docs/procreate-handbook/photos/animation/animation-options/01-animation-options.jpg

---

## Options — https://help.procreate.com/procreate/handbook/animation/animation-options

Résumé : « Access and adjust options for individual frames of your animation. »

### Frame Options (menu complet)
**Technique** : tap sur une frame de la Timeline la sélectionne ; un second tap ouvre le menu
Frame Options, qui contrôle les réglages propres à CETTE frame individuelle (contrairement au
menu Settings qui régit l'animation entière — voir page Settings).
**Visuel** : popup « Frame options » ancré à la frame, contenant le slider Hold duration puis
les boutons Duplicate/Delete.
**Images** : docs/procreate-handbook/photos/animation/animation-options/01-animation-options.jpg

### Hold Duration
**Technique** : slider réglant le nombre de frames pendant lesquelles un même dessin reste
affiché avant de passer au suivant, créant une pause dans le mouvement. Plage : de « None »
(pas de hold) à un maximum de 120 frames. Méthode de calcul suggérée : à 12 images par
seconde, une pause d'une seconde doit être réglée à 12 frames de hold. La Timeline représente
visuellement un hold par une série de frames grisées consécutives — un hold de 5 frames
affiche 5 frames grisées à la suite. Ramener le slider à « None » supprime le hold.
**Visuel** : slider horizontal dans le popup Frame Options, valeur numérique affichée à
droite (« None » ou un nombre) ; frames tenues affichées grisées dans la bande de la
Timeline juste après la frame concernée.
**Images** : docs/procreate-handbook/photos/animation/animation-options/02-animation-options.jpg

### Duplicate (frame)
**Technique** : dans Frame Options, tap Duplicate crée une copie de la frame sélectionnée,
positionnée juste à côté d'elle dans la Timeline. Annulable par tap à deux doigts.
**Visuel** : entrée du popup Frame Options.
**Images** : docs/procreate-handbook/photos/animation/animation-options/01-animation-options.jpg

### Delete (frame)
**Technique** : dans Frame Options, tap Delete retire la frame sélectionnée. Annulable par
tap à deux doigts.
**Visuel** : entrée du popup Frame Options.
**Images** : docs/procreate-handbook/photos/animation/animation-options/01-animation-options.jpg

### Animation Foreground
**Technique** : verrouille une frame comme élément de premier plan flottant, permanent,
affiché par-dessus toutes les autres frames de l'animation. Dans la Timeline, tap sur la
frame la plus à droite pour ouvrir Frame Options, puis bascule le toggle Foreground.
Contraintes : seule la frame la plus à droite peut être désignée Foreground ; une seule frame
Foreground possible à la fois ; tout calque créé ensuite apparaît à gauche de la frame
Foreground et ne peut jamais la dépasser ; le contenu de ces frames est toujours recouvert par
celui du Foreground. Dans le panneau Layers, la frame Foreground se verrouille en position la
plus haute (ne peut pas glisser sous d'autres calques). Répéter le tap sur le toggle pour
revenir à une frame normale.
**Visuel** : toggle Foreground dans Frame Options, disponible uniquement sur la frame la plus
à droite ; visible dans l'exemple sur une animation de formes abstraites.
**Images** : docs/procreate-handbook/photos/animation/animation-options/03-animation-options.jpg

### Animation Background
**Technique** : verrouille une frame comme élément de fond permanent, sous-jacent à toutes
les autres frames de l'animation. Dans la Timeline, tap sur la frame la plus à gauche pour
ouvrir Frame Options, puis bascule le toggle Background. Contraintes symétriques du
Foreground : seule la frame la plus à gauche peut être désignée Background ; une seule frame
Background possible à la fois ; tout calque créé ensuite apparaît à droite du Background et ne
peut jamais passer devant lui ; le contenu de ces frames chevauche toujours celui du
Background. Dans le panneau Layers, la frame Background se verrouille en position la plus
basse. Répéter le tap sur le toggle pour revenir à une frame normale.
**Visuel** : toggle Background dans Frame Options, disponible uniquement sur la frame la plus
à gauche ; la Timeline affiche alors une vignette blanche/vide en première position.
**Images** : docs/procreate-handbook/photos/animation/animation-options/04-animation-options.jpg

---

## Settings — https://help.procreate.com/procreate/handbook/animation/animation-settings

Résumé : « Change the timing, appearance and attributes of your animation. »

### Settings Menu (accès)
**Technique** : tap sur Settings à droite de la barre d'outils Animation Assist ouvre le menu
Settings, qui contrôle les réglages de l'animation ENTIÈRE et de l'interface Animation Assist
(par opposition à Frame Options qui régit une frame individuelle — voir page Options).
**Visuel** : panneau overlay intitulé « Settings », ancré près du bouton Settings de la
Timeline.
**Images** : docs/procreate-handbook/photos/animation/animation-settings/01-animation-settings.jpg

### Frames per Second
**Technique** : slider réglant la vitesse de lecture de l'animation, de 1 à 60 images par
seconde. L'animation traditionnelle tourne typiquement autour de 12 dessins uniques par
seconde ; l'animation de qualité cinéma peut monter jusqu'à 24 images par seconde. Plus le
nombre d'images par seconde est élevé, plus l'animation paraît fluide. Ce réglage sert aussi à
accélérer/ralentir une animation existante (ralentir en abaissant le FPS, ou en ajoutant
davantage de frames intermédiaires).
**Visuel** : slider horizontal, valeur numérique affichée à droite (exemples observés : 17,
puis 24).
**Images** : docs/procreate-handbook/photos/animation/animation-settings/02-animation-settings.jpg

### Onion Skinning (mécanisme)
**Technique** : affiche des copies semi-transparentes des dessins situés de part et d'autre
de la frame courante, pour aider à juger la progression du mouvement (référence directe à la
technique d'animation traditionnelle sur table lumineuse, d'où le nom « onion-skinning »).
Les frames immédiatement voisines de la frame courante apparaissent presque pleines, celles
plus éloignées deviennent progressivement plus transparentes.
**Visuel** : silhouettes fantômes semi-transparentes superposées au dessin actif sur le
canevas.
**Images** : docs/procreate-handbook/photos/animation/animation-settings/01-animation-settings.jpg

### Onion Skin Frames
**Technique** : slider réglant le nombre de frames affichées de chaque côté en onion-skinning.
Plage : de « None » (seule la frame courante visible) à un maximum de 12 frames environnantes
(valeur « Max » observée dans l'interface).
**Visuel** : slider horizontal, valeur numérique ou « Max » affichée à droite.
**Images** : docs/procreate-handbook/photos/animation/animation-settings/04-animation-settings.jpg

### Onion Skin Opacity
**Technique** : slider réglant la transparence des frames d'onion-skin. Plage : de 0 %
(frames environnantes invisibles) à 100 % (frames environnantes presque totalement solides).
**Visuel** : slider horizontal, valeur en pourcentage affichée à droite (exemples observés :
32 %, puis 40 %).
**Images** : docs/procreate-handbook/photos/animation/animation-settings/04-animation-settings.jpg

### Blend Primary Frame
**Technique** : toggle qui, par défaut désactivé, affiche la frame primaire (courante) en
solide par-dessus toutes les frames secondaires (onion-skinnées). Activer ce toggle lui donne
un rendu plus fondu/transparent, mélangé aux frames environnantes.
**Visuel** : toggle simple dans le panneau Settings.
**Images** : docs/procreate-handbook/photos/animation/animation-settings/01-animation-settings.jpg

### Onion skin colors
**Technique** : par défaut, les frames secondaires situées APRÈS la frame courante
apparaissent en vert, celles situées AVANT en rouge. Tap sur le bouton Onion skins colors
ouvre le Color Panel : tap sur le bouton (vert par défaut) en haut à droite du panneau Colors
pour changer la couleur des frames secondaires avant ; tap sur le bouton (rouge par défaut) en
haut à gauche pour changer la couleur des frames secondaires arrière.
**Visuel** : panneau Colors avec deux barres de sélection au sommet (une par couleur avant/
arrière), roue teinte/saturation classique de Procreate en dessous ; sur le canevas, les
fantômes d'onion-skin changent immédiatement de teinte (cyan observé en exemple).
**Images** : docs/procreate-handbook/photos/animation/animation-settings/03-animation-settings.jpg

### One Shot / Loop / Ping Pong (mécanisme)
**Technique** : 3 boutons en haut du panneau Settings définissent le mode de lecture bouclée
de l'animation entière :
- **Loop** : les frames se jouent de bout en bout puis reviennent immédiatement au début pour
  rejouer en boucle continue. Idéal pour les mouvements répétitifs continus (ex. cycle de
  marche) ; c'est aussi le mode de lecture standard des GIF animés sur le web, que le contenu
  ait été pensé pour boucler ou non.
- **Ping Pong** : les frames se jouent de bout en bout, puis de la fin vers le début, puis le
  cycle recommence — effet de mouvement qui rebondit (comme une balle de ping-pong). Idéal
  pour les mouvements en boucle qui reviennent sur eux-mêmes (certains pas de danse).
- **One Shot** : les frames se jouent une seule fois de bout en bout puis s'arrêtent. Idéal
  pour une animation narrative simple avec un début et une fin.
**Visuel** : 3 boutons en haut du panneau Settings, l'option active surlignée en bleu avec une
coche (« Loop » coché dans les captures observées).
**Images** : docs/procreate-handbook/photos/animation/animation-settings/01-animation-settings.jpg

---

## Share — https://help.procreate.com/procreate/handbook/animation/animation-share

Résumé : « Share your animation with the world in a variety of useful formats. »

### Share Animation (accès)
**Technique** : tap sur l'icône clé à molette (haut gauche, bouton Actions) puis tap Share.
Dans la section Share Layers du menu Share, 3 formats principaux sont pensés pour l'export
d'animation (Animated GIF/PNG/MP4, plus Animated HEVC) ; chaque format utilise les calques de
l'œuvre différemment. Règle commune : seuls les calques visibles sont exportés.
**Visuel** : menu Actions déroulé sur l'onglet Share, sections « Share Image » (formats
statiques) et « Share Layers » (formats multi-calques/animation) clairement séparées.
**Images** : docs/procreate-handbook/photos/animation/animation-share/01-animation-share.jpg

### Animated GIF (page Share Animation)
**Technique** : Actions → Share → Animated GIF ouvre l'interface dédiée. Choix Max Resolution
(meilleure qualité, fichier plus lourd) ou Web Ready (qualité réduite, fichier plus léger) ;
boucle par défaut. Chaque calque devient une frame, le calque du bas apparaît en premier.
Slider Frames per second pour la vitesse ; options additionnelles : Dithering (toggle),
Per frame color palette (toggle), Transparent background (toggle). Astuce officielle : le GIF
est le format le plus courant et le plus polyvalent pour les animations web. Exemple observé :
fichier « Swirl », Max Resolution, 24 FPS, Dithering activé, poids annoncé 183,6 Mo.
**Visuel** : interface plein écran dédiée, nom et poids du fichier affichés en haut, aperçu
live de l'animation à droite, réglages à gauche, boutons Cancel/Export en haut à droite.
**Images** : docs/procreate-handbook/photos/animation/animation-share/02-animation-share.jpg

### Animated PNG (page Share Animation)
**Technique** : Actions → Share → Animated PNG. Qualité visuelle supérieure au GIF, mais
support pas encore universel (mise en garde officielle). Mêmes options Max Resolution/Web
Ready et boucle par défaut ; chaque calque devient une frame (bas = premier) ; slider Frames
per second ; option Transparent background (sans Dithering ni palette par frame,
contrairement au GIF). Astuce officielle : le PNG est idéal pour les animations avec des
éléments transparents. Exemple observé : même fichier « Dark Matter », Max Resolution, 24
FPS, poids 306 Mo (le plus lourd des 4 formats comparés).
**Visuel** : même interface type que Animated GIF, avec moins de réglages (pas de Dithering ni
de palette par frame).
**Images** : docs/procreate-handbook/photos/animation/animation-share/03-animation-share.jpg

### Animated MP4 (page Share Animation)
**Technique** : Actions → Share → Animated MP4. Fonctionnalité proche des GIF/PNG animés, mais
utilise un encodage JPEG par frame : PAS de fond transparent possible (aucun toggle
correspondant dans l'interface). Fichier nettement plus léger que GIF/PNG. Mêmes options Max
Resolution/Web Ready, boucle par défaut, slider Frames per second. Astuce officielle : le MP4
s'appuie sur des JPEG comme base de ses frames, d'où un poids potentiellement réduit. Exemple
observé : même fichier « Dark Matter », Max Resolution, 24 FPS, poids 2,4 Mo (environ 127×
plus léger que le PNG animé équivalent).
**Visuel** : même interface type que GIF/PNG, SANS toggle Transparent background.
**Images** : docs/procreate-handbook/photos/animation/animation-share/04-animation-share.jpg

### Animated HEVC (page Share Animation)
**Technique** : Actions → Share → Animated HEVC. Fonctionnalité proche du MP4 animé ;
différence clé : le HEVC PEUT avoir un fond transparent (toggle Transparent background
présent, contrairement au MP4). Fichier tout aussi léger que le MP4. Mêmes options Max
Resolution/Web Ready, boucle par défaut, slider Frames per second. Exemple observé : même
fichier « Dark Matter », Max Resolution, 24 FPS, poids 2,4 Mo (identique au MP4 dans
l'exemple, malgré la capacité de transparence en plus).
**Visuel** : même interface type que MP4, AVEC toggle Transparent background.
**Images** : docs/procreate-handbook/photos/animation/animation-share/05-animation-share.jpg

