# Référentiel Procreate — 4. Selections, Transform, Adjustments, 3D Painting (hors périmètre)

> Relevé exhaustif et verbatim (traduit) des sections **Selections**, **Transform** et
> **Adjustments** du manuel officiel Procreate (help.procreate.com/procreate/handbook/…), en
> vue d'intégrer ces fonctionnalités dans Encre Infinie. La section **3D Painting** est
> également relevée mais **HORS PÉRIMÈTRE** (décision du propriétaire) — traitée de façon
> condensée en fin de document, sans détail de réglages.
>
> Méthode : téléchargement HTML brut (`curl -A "Mozilla/5.0"`) + extraction du texte intégral
> et des images via un parseur `html.parser` maison (le site ne publie ni `__NEXT_DATA__` ni
> JSON Sanity exploitable ; le contenu est déjà présent dans le HTML statique, à l'intérieur
> de `<main id="page-content">`, après le fil d'Ariane).
>
> Pour chaque fonction/réglage documenté (un `<h2>`/`<h3>` du manuel), 5 rubriques :
> **Technique** (description exacte, type de contrôle, plage/unité, défaut, cas limites),
> **Visuel** (emplacement, disposition, icône, états, animations, retours visuels),
> **Usage** (comment un artiste s'en sert, pas à pas — gestes, ordre des étapes, cas typiques,
> pièges), **Effet des réglages** (ce que chaque valeur change concrètement dans le résultat
> et quand choisir quoi), **Images** (chemins locaux des captures).
>
> **35 pages** couvertes : 7 (Selections) + 8 (Transform) + 12 (Adjustments) + 8 (3D Painting,
> condensé). Les chemins d'images sont relatifs à `docs/procreate-handbook/photos/`. Les
> icônes de gestes de la main (`assets.procreate.art/handbook/hands/*.png`, réutilisées sur
> des dizaines de pages du manuel) sont signalées `[icône geste]` plutôt que rattachées à un
> réglage précis.

---

## Selections — https://help.procreate.com/procreate/handbook/selections

### Overview (résumé de section)

**Technique** : Page de sommaire pure, sans réglage. Phrase d'intro : « Procreate gives you
the power to adjust any part of your image with the fine control you need. Explore four
versatile selection methods and a range of advanced options. » Six vignettes de section
(chacune : titre + une phrase + bouton **See section**) : Interface and Gestures, Automatic,
Freehand, Rectangle and Ellipse, Advanced, Settings.

**Visuel** : Liste verticale de blocs séparés par un filet horizontal fin (`divider`), chaque
bloc = `<h2>` + `<p>` + lien bouton bleu « See section » avec chevron.

**Images** : aucune sur cette page.

---

### Interface and Gestures — .../selections/selections-interface

#### Gestures (protection de la zone active)

**Technique** : Concept général, pas un contrôle : une sélection active « protège » le
reste de l'image. Toute action de peinture/estompage/gomme/remplissage/transformation ne
s'applique qu'à l'intérieur de la zone sélectionnée, le reste restant intact.

**Visuel** : Pas d'illustration dédiée propre à ce paragraphe (texte d'intro).

**Usage** : C'est le réflexe de base avant toute retouche localisée — l'artiste active une
sélection avant de repeindre un objet, corriger un détail ou isoler une zone à ajuster, pour
ne jamais risquer de déborder sur le reste du dessin.

**Effet des réglages** : Pas un réglage gradué — protection binaire : à l'intérieur de la
sélection, tout est éditable ; à l'extérieur, tout est protégé. Aucune valeur intermédiaire.

**Images** : `selections/selections-interface/01-selections-interface.jpg`

#### Create (créer une sélection)

**Technique** : Tap sur le bouton *Selection* (icône ruban) dans la barre du haut → ouvre la
*Selection toolbar* en bas d'écran. Aucune valeur numérique ; c'est un simple bouton
d'activation/bascule.

**Visuel** : Une **ligne pointillée en mouvement** (marching ants non validées) délimite en
temps réel la sélection en cours de tracé.

**Usage** : Premier geste systématique de toute sélection, quel que soit le mode final voulu
— on tape Selection avant de choisir Automatic/Freehand/Rectangle/Ellipse.

**Effet des réglages** : N/A (bouton d'activation, pas de valeur).

**Images** : `[icône geste]` (tap).

#### Undo and Redo (pendant le tracé)

**Technique** : *Two-finger tap* = Undo de la dernière action ; *three-finger tap* = Redo.
Fonctionne pendant le dessin de la sélection elle-même (avant validation).

**Visuel** : Aucun retour visuel dédié documenté au-delà du résultat de l'action annulée/rétablie.

**Usage** : Utile dès qu'un nœud est mal placé en Freehand/Polygon — corriger sans tout
recommencer. Se fait AVANT validation, donc distinct de l'Undo général de l'application.

**Effet des réglages** : Binaire (annule/rétablit la dernière action de tracé) — aucune
plage de valeurs.

#### Commit (valider)

**Technique** : Taper **n'importe quel autre outil** commite la sélection courante.

**Visuel** : La ligne pointillée en mouvement est remplacée par un ombrage : **lignes
diagonales semi-transparentes en mouvement** recouvrent la zone *hors* sélection (convention
inverse d'un logiciel comme Photoshop où ce sont les bords sélectionnés qui pointillent — ici
c'est le non-sélectionné qui est hachuré).

**Usage** : Dès que la forme voulue est tracée, taper directement l'outil cible (Paint,
Smudge...) plutôt que de chercher un bouton « valider » séparé — un seul tap fait les deux
(valider + activer l'outil).

**Effet des réglages** : Bascule ferme du mode « tracé » vers le mode « édition » — aucune
valeur, mais change le retour visuel (pointillés → hachures).

#### Edit (éditer la zone sélectionnée)

**Technique** : Une fois une zone sélectionnée, les outils disponibles sont **Paint, Smudge,
Erase, Fill**, et Transform ; tous n'affectent que l'intérieur, le reste restant intact. Taper
l'outil désiré pour démarrer.

**Visuel** : Le bouton *Selection* ET le bouton de l'outil actif restent tous deux
**surlignés/actifs** simultanément (double état visuel : on est « en sélection » ET « dans
tel outil »).

**Usage** : Une fois la sélection commitée, on peut enchaîner plusieurs outils (Paint puis
Smudge puis Erase) sans jamais perdre la sélection tant qu'on ne retape pas Selection —
pratique pour un nettoyage multi-étapes d'une même zone (repeindre puis adoucir les bords).

**Effet des réglages** : N'affecte pas le rendu lui-même, seulement quels outils sont
« autorisés » à l'intérieur de la zone protégée.

#### Cancel (annuler)

**Technique** : Retaper le bouton *Selection* referme le mode sélection et revient à l'œuvre,
sans valider.

**Usage** : Pour abandonner une sélection ratée (tracé qui a dérapé) sans l'appliquer — plus
rapide que Clear + Undo.

**Effet des réglages** : Binaire, aucune valeur.

#### Interface (vue d'ensemble des 4 modes + boutons)

**Technique** : Résumé d'ensemble : « Select content with a fluid hand-drawn line. Tap to
make a polygonal selection. Use a rectangle or ellipse to quickly grab the area you need. Or
simply touch, and let the Automatic selection tool do the work for you. »

**Usage** : Sert de point de repère avant d'apprendre les 4 modes en détail ci-dessous — pas
un geste en soi.

**Effet des réglages** : N/A (page de résumé).

**Images** : bloc de 10 numéros de légende (`12345678910`) associés à un schéma annoté de
l'interface complète (capture non individualisée par le parseur — 1 image mère).

#### Selection Button

**Technique** : Bouton dans la **barre de menu du haut**, icône **ruban** (ribbon symbol). Tap
→ ouvre la *Selection toolbar*.

**Visuel** : Icône ruban en haut ; ouverture de la barre du bas au tap.

**Usage** : Toujours le point de départ, quel que soit le mode voulu ensuite ; reste
« highlighted » pendant toute la durée de la sélection — repère visuel que le mode est actif.

**Effet des réglages** : N/A (bouton d'activation, pas un réglage gradué).

**Images** : `selections/selections-interface/01-selections-interface.jpg`

#### Selection Mode buttons (les 4 modes)

**Technique** : Barre du bas, **4 boutons** : **Automatic**, **Freehand** (mode par défaut à
l'activation), **Rectangle**, **Ellipse**. Chacun redéfinit la façon de tracer la zone ;
on peut changer de mode à la volée sur la même sélection en cours (« Switch between modes for
even more control »).

- *Automatic* : sélectionne une zone entière en un tap ; seuil ajustable comme *ColorDrop*
  (glissé du doigt).
- *Freehand* : ligne main levée fluide OU ligne polygonale par taps ; combinables.
- *Rectangle*/*Ellipse* : glisser une forme sur le contenu à sélectionner.

**Visuel** : 4 icônes dans la Selection toolbar ; mode par défaut = Freehand (surligné à
l'ouverture).

**Usage** : Choisir le mode selon la forme du sujet — Automatic pour une zone de couleur
homogène (le ciel), Freehand pour un contour organique (un personnage), Rectangle/Ellipse
pour un cadre géométrique (une fenêtre, un cercle). Changer de mode en cours permet de
combiner, par exemple, une Ellipse de base puis des ajouts Freehand pour les irrégularités.

**Effet des réglages** : Chaque mode change uniquement LA MÉTHODE DE TRACÉ, pas le
comportement de validation/Add/Remove qui reste commun aux 4.

**Images** : `selections/selections-interface/03-selections-interface.jpg`,
`selections/selections-interface/04-selections-interface.jpg`

#### Add

**Technique** : Comportement dépendant du mode actif.
- *Freehand/Rectangle/Ellipse* : un premier tap sur **Add** permet de dessiner puis d'ajouter
  d'autres sélections à l'existant ; en *Freehand*, un **second tap sur Add** ferme
  automatiquement toute boucle restée ouverte.
- *Automatic* : le bouton **Add est grisé** (désactivé) car la fonction est déjà intégrée au
  mode — tout tap sur le canvas ajoute directement à la sélection Automatic.

**Visuel** : Bouton grisé en mode Automatic (état désactivé visible).

**Usage** : Construire une sélection complexe par couches successives — ex. sélectionner un
personnage en plusieurs fois (tête, corps, bras) plutôt qu'en un seul tracé continu difficile.
En Automatic, il suffit de continuer à taper (Add implicite).

**Effet des réglages** : Union booléenne (OR) des zones — chaque nouvelle zone s'ajoute sans
jamais retirer ce qui existait déjà.

#### Remove

**Technique** : Fonction inverse exacte de Add : dessiner (Freehand/Rectangle/Ellipse) une
zone puis taper **Remove** la soustrait de la sélection existante.

**Usage** : Corriger un débordement après un Add trop généreux (ex. la sélection Automatic a
débordé sur un objet voisin de teinte proche) — retirer localement sans recommencer toute la
sélection.

**Effet des réglages** : Soustraction booléenne (AND NOT) — retire uniquement l'intersection
entre la nouvelle forme dessinée et la sélection existante.

#### Invert

**Technique** : Bascule (toggle) qui inverse intérieur/extérieur de la sélection courante ;
retaper inverse à nouveau (retour à l'état d'origine).

**Usage** : Pratique pour sélectionner « tout sauf le sujet » — ex. sélectionner un
personnage puis Invert pour appliquer un effet uniquement au fond.

**Effet des réglages** : Bascule binaire (intérieur ↔ extérieur) ; aucune valeur
intermédiaire, mais change radicalement quelle zone est protégée.

#### Copy & Paste

**Technique** : Un tap duplique le contenu sélectionné sur un **nouveau calque** nommé
littéralement **« From selection »**.

**Visuel** : Icône unique ; pas de sous-menu.

**Usage** : Dupliquer un élément pour le repositionner ailleurs sans toucher à l'original
(ex. dupliquer une feuille pour composer un feuillage) ; le nouveau calque « From selection »
peut ensuite être transformé librement sans risque pour l'original.

**Effet des réglages** : N/A (action, pas un réglage) — le résultat est toujours un nouveau
calque identique au contenu sélectionné.

#### Feather

**Technique** : Slider de **0 % à un pourcentage plus élevé**, valeur par défaut **0 %** (bord
net/*crisp*). Plus la valeur augmente, plus les bords de la sélection sont adoucis/diffus.
**Prévisualisation en temps réel** pendant le glissé du slider (le masque de sélection change
visuellement en direct).

**Visuel** : Slider apparaissant au tap sur le bouton *Feather*.

**Usage** : À utiliser pour fondre un élément collé (après Copy & Paste, par exemple) dans
son nouvel environnement, ou adoucir la limite d'un effet de peinture localisé pour éviter un
bord dur visible.

**Effet des réglages** : **0 %** = bord parfaitement net (aucune transition) — adapté aux
découpes précises (objets manufacturés, texte). Valeurs croissantes = zone de transition de
plus en plus large et progressive — adapté aux éléments organiques (peau, fumée, nuages) où
un bord dur trahirait le montage. Trop haut sur une petite sélection peut faire disparaître
complètement le centre net de la zone.

#### Save & Load

**Technique** : Tap **Save & Load** → popup *Selections* → bouton **+** (coin supérieur droit)
pour enregistrer la sélection courante ; tap sur une entrée de la liste pour la recharger.
Approfondi dans la page *Advanced*.

**Visuel** : Popup avec liste + vignettes (miniatures de la forme sélectionnée).

**Usage** : Pour un motif ou une forme réutilisée souvent dans la même œuvre (ex. le même
gabarit de fenêtre répété sur une façade) — évite de retracer la forme à chaque fois.

**Effet des réglages** : N/A (stockage), mais sauvegarder AVANT de continuer à modifier la
sélection courante garantit de ne pas perdre le tracé en cas d'erreur ultérieure.

#### Color Fill

**Technique** : Toggle — tap **Color Fill** fait passer l'icône du pot de peinture au **bleu**
(état actif). Toute nouvelle sélection créée pendant que l'état est actif se remplit
automatiquement de la couleur courante. En mode *Freehand*, taper le **nœud circulaire** de
fermeture ferme ET remplit en un geste. Un second tap sur Color Fill désactive la fonction.

**Astuce du manuel** : changer la couleur courante *avant* de sortir de Color Fill change
rétroactivement la couleur de toute sélection déjà remplie pendant que le mode était actif —
« a simple way to experiment with color choice ».

**Visuel** : Icône *Paint Bucket*, viré au bleu quand actif.

**Usage** : Remplissage rapide de formes multiples de la même couleur (ex. base color d'un
personnage en à-plats) — activer Color Fill une fois puis enchaîner les sélections, chacune
se remplissant automatiquement, plutôt que de faire Sélection→ColorDrop pour chaque forme.

**Effet des réglages** : Pas un slider mais un toggle ; changer la couleur active PENDANT que
Color Fill est actif recolore rétroactivement toutes les formes déjà remplies durant cette
session — utile pour tester rapidement une palette sur plusieurs zones à la fois.

#### Clear

**Technique** : Supprime la sélection active. Un **two-finger tap** juste après annule ce
Clear (undo dédié, distinct de l'undo générique).

**Usage** : Repartir de zéro sur une sélection mal engagée sans quitter le mode Sélection.

**Effet des réglages** : Binaire ; le filet de sécurité (two-finger tap pour annuler) rend le
geste sans risque même en cas de tap accidentel.

**Images (page complète, dans l'ordre du DOM)** :
`selections/selections-interface/01-selections-interface.jpg` (1),
`[icône geste 1-finger]` (2),
`selections/selections-interface/03-selections-interface.jpg` (3),
`selections/selections-interface/04-selections-interface.jpg` (4),
`[icône geste 2-finger]` (5),
`selections/selections-interface/06-selections-interface.jpg` (6),
`selections/selections-interface/07-selections-interface.jpg` (7),
`[icône geste left-point]` (8),
`selections/selections-interface/09-selections-interface.jpg` (9)

---

### Automatic — .../selections/selections-automatic

#### Create

**Technique** : Selection button → Selection toolbar → tap **Automatic**. Puis chaque tap
supplémentaire sur une zone du canvas **ajoute** cette zone à la sélection Automatic
(comportement additif natif du mode, sans bouton Add distinct).

**Astuce du manuel** : sélectionner d'abord en Automatic puis basculer en Freehand pour
affiner (« make fine adjustments »).

**Usage** : Idéal en premier passage sur une zone de couleur homogène et bien délimitée (ciel,
mur uni, arrière-plan) — geste le plus rapide des 4 modes quand le sujet s'y prête. Moins
adapté à un dégradé complexe ou un sujet aux bords très texturés.

**Effet des réglages** : N/A (activation du mode).

**Images** : `selections/selections-automatic/01-selections-automatic.jpg`

#### Adjust (Selection Threshold)

**Technique** : Tap pour sélectionner une zone, puis **Tap-and-Hold** invoque le réglage
**Selection Threshold**. **Glisser le doigt gauche/droite** ajuste le seuil : gauche = réduit
la zone, droite = augmente (la sélection « déborde » alors vers les zones de couleur proche
avoisinantes). **Fonctionne exactement comme le seuil de *ColorDrop*** (référence croisée
explicite du manuel — comportement identique documenté ailleurs dans Colors).

**Visuel** : La sélection s'affiche en **couleurs inversées** — ex. une grande zone bleue
sélectionnée apparaît **jaune**.

**Usage** : Après le premier tap, évaluer visuellement (via les couleurs inversées) si la
sélection couvre bien toute la zone voulue ; si elle est trop restreinte, tap-and-hold puis
glisser à droite jusqu'à couvrir la zone en évitant de déborder sur les objets voisins de
teinte proche.

**Effet des réglages** : Seuil bas (glissé à gauche) = sélection stricte, seulement les
pixels très proches de la couleur d'origine — utile sur un sujet aux bords nets et
contrastés. Seuil élevé (glissé à droite) = tolérance large, la sélection « coule » vers les
teintes voisines — utile sur un dégradé doux, mais risque de déborder si le contraste avec le
fond est faible.

**Images** : `[icône geste left-point]`, `selections/selections-automatic/03-selections-automatic.jpg`

#### Add

**Technique** : Continuer à taper d'autres zones les ajoute automatiquement (pas de bouton
dédié, cf. ci-dessus). Alternative : basculer vers un autre mode de sélection (Freehand,
Rectangle, Ellipse) pour ajouter des formes de nature différente à la même sélection globale.

**Usage** : Pour couvrir plusieurs zones disjointes de même teinte (ex. plusieurs nuages
séparés dans un ciel) sans changer de mode.

**Effet des réglages** : Union simple, sans nouveau seuil — chaque nouvelle zone tapée
utilise le seuil courant.

#### Commit and Edit

**Technique** : Taper un autre outil applique la sélection. Le retour visuel de validation
(hachures diagonales semi-transparentes mobiles hors de la zone) est identique à celui du
mode générique. Outils ensuite disponibles : **Paint, Smudge, Erase, ColorDrop**, Transform.

**Usage** : Une fois la sélection jugée satisfaisante (via l'aperçu en couleurs inversées),
taper directement l'outil voulu — pas besoin de bouton de validation séparé.

**Effet des réglages** : N/A (transition d'état).

**Images** : `[icône geste 1-finger]`, `selections/selections-automatic/05-selections-automatic.jpg`,
`selections/selections-automatic/06-selections-automatic.jpg`,
`selections/selections-automatic/07-selections-automatic.jpg`

#### Cancel

**Technique** : Retaper *Selection button* annule et revient à l'œuvre.

**Usage** : Repartir de zéro si le seuil réglé a fini par tout englober (sélection devenue
inutilisable).

**Effet des réglages** : N/A.

---

### Freehand — .../selections/selections-freehand

#### Create

**Technique** : Selection button → Selection toolbar → tap **Freehand**.

**Usage** : Choisir Freehand pour un sujet organique, aux contours irréguliers, qu'un
rectangle ou une ellipse ne pourrait pas approcher correctement.

**Effet des réglages** : N/A.

#### Freehand (tracé main levée)

**Technique** : Dessiner n'importe quelle forme au doigt ou au Pencil. **On peut lever et
reposer le doigt/stylet** sans casser le tracé — la ligne continue depuis le dernier point au
lieu de fermer une boucle prématurément. Les gestes de navigation (zoom/pan/rotation)
restent utilisables **pendant** le mode Sélection.

**Usage** : Tracer en suivant le contour du sujet ; profiter de la possibilité de lever le
doigt pour faire une pause (ex. zoomer pour plus de précision sur un détail) sans perdre le
tracé en cours — utile sur les grands sujets où un seul geste continu serait physiquement
impossible sur l'écran.

**Effet des réglages** : N/A (pas un réglage gradué — la précision dépend uniquement de la
dextérité du geste et du niveau de zoom).

**Images** : `selections/selections-interface/04-selections-interface.jpg`, `[icône geste left-point]`

#### Polygon (nœuds polygonaux)

**Technique** : Chaque **tap** dépose un **nœud d'angle** ; les nœuds successifs sont reliés
par une **ligne droite en pointillés** depuis le nœud précédent — construction de formes
géométriques/anguleuses point par point.

**Astuce du manuel** : combiner Freehand et Polygon dans une même sélection pour des formes
uniques.

**Usage** : Préférer ce mode pour un sujet aux arêtes droites (un bâtiment, un objet
manufacturé) — poser un nœud à chaque angle donne un contour propre bien plus vite qu'en main
levée.

**Effet des réglages** : N/A ; combiner avec Freehand permet de gérer un sujet mixte (murs
droits + toit arrondi, par exemple).

**Images** : `selections/selections-interface/03-selections-interface.jpg`, `[icône geste 1-finger]`

#### Commit and Edit (3 façons de clore)

**Technique** — 3 méthodes explicites, au choix :
1. **Tap the starting point** : un **cercle gris** matérialise l'origine du tracé ; le taper
   ferme la boucle.
2. **Tap the Add/Remove buttons** : applique la sélection tout en restant en mode Sélection
   pour d'autres modifications.
3. **Tap any tool** : commite et bascule directement vers l'édition (retour visuel = hachures
   diagonales semi-transparentes mobiles hors zone).

Outils ensuite disponibles : Paint, Smudge, Erase, ColorDrop, Transform.

**Usage** : Choisir la méthode de clôture selon l'intention : fermer sur le point de départ
si la sélection est terminée et qu'on veut enchaîner un ajout ; Add/Remove si on veut
continuer à raffiner ; taper un outil directement si on est sûr du résultat et veut peindre
tout de suite.

**Effet des réglages** : N/A (3 chemins équivalents vers le même résultat final commité).

**Images** : `selections/selections-interface/06-selections-interface.jpg`,
`selections/selections-freehand/06-selections-freehand.jpg`

#### Cancel

**Technique** : Retaper *Selection* pour sortir sans valider.

**Usage** : cf. généralités (Selections → Interface and Gestures → Cancel).

**Effet des réglages** : N/A.

---

### Rectangle and Ellipse — .../selections/selections-shape

#### Create

**Technique** : Selection button → toolbar → tap **Rectangle** ou **Ellipse** → *touch and
drag* la forme sur le contenu visé. **Formes multiples combinables** : créer plusieurs
ellipses/rectangles (ou un mélange des deux), puis tap **Add** pour les unir en une seule
sélection ; on peut aussi démarrer en Ellipse puis ajouter du Freehand main levée ("mix and
match selection modes freely"). Navigation (zoom/pan/rotation) disponible pendant le tracé.

**Usage** : Rectangle pour une fenêtre, un cadre, un écran ; Ellipse pour un visage, une
roue, un ballon — gain de temps énorme vs Freehand sur ces formes régulières. Combiner
plusieurs formes + Add pour construire une silhouette géométrique complexe (ex. un robot en
blocs).

**Effet des réglages** : N/A (le tracé « touch and drag » définit directement la taille/
position finale, pas de réglage intermédiaire).

**Images** : `selections/selections-shape/01-selections-shape.jpg`,
`selections/selections-shape/02-selections-shape.jpg`

#### Commit and Edit

**Technique** : Même duo que les autres modes — **Add/Remove** (reste en mode Sélection) ou
**tap un outil** (valide, hachures diagonales mobiles hors zone). Outils : Paint, Smudge,
Erase, ColorDrop, Transform.

**Usage** : cf. généralités (Add/Remove pour raffiner, tap outil pour valider directement).

**Effet des réglages** : N/A.

**Images** : `[icône geste 1-finger]`, `selections/selections-shape/04-selections-shape.jpg`

---

### Advanced — .../selections/selections-advanced

#### Reload Previous Selection

**Technique** : **Tap-and-hold** sur le bouton *Selection* recharge la dernière sélection
utilisée. Notification **« Mask Reloaded »** dans la barre système. Réactive automatiquement
le mode Sélection pour d'autres modifications.

**Usage** : Raccourci précieux quand on vient de valider une sélection par erreur (tap
accidentel sur un outil) et qu'on veut la récupérer sans la retracer — tap-and-hold immédiat
sur Selection.

**Effet des réglages** : N/A (récupère l'état exact précédent, aucun paramètre).

**Images** : `selections/selections-advanced/01-selections-advanced.jpg`, `[icône geste hold]`

#### Save and Load Selections — Save

**Technique** : Tap **Save & Load** → tap **+** (coin supérieur droit du popup *Selections*)
→ la sélection est enregistrée sous l'étiquette **« Selection # »** avec **vignette de
prévisualisation** de la forme sélectionnée.

**Usage** : Sauvegarder une sélection dès qu'on anticipe la réutiliser plus tard dans la même
session (ou une session future) — ex. le contour d'un personnage récurrent dans une planche
de BD.

**Effet des réglages** : N/A.

**Images** : `selections/selections-advanced/03-selections-advanced.jpg`

#### Save and Load Selections — Load

**Technique** : Tap **Save & Load** → tap une entrée sauvegardée dans la liste → recharge cette
sélection ; modifications ultérieures possibles.

**Usage** : Recharger une forme sauvegardée pour l'appliquer à un nouvel endroit/calque de la
même œuvre.

**Effet des réglages** : N/A.

**Images** : `selections/selections-advanced/04-selections-advanced.jpg`

#### Select Layer Contents

**Technique** : Dans le panneau **Layers**, tap un calque → *Layer Options* → **Select**.
**Raccourci** documenté : **tap-and-hold à deux doigts** directement sur le calque. Cette
action sélectionne **tous les pixels peints** de ce calque (union de toutes les zones
opaques), **respecte la transparence existante** (ne sélectionne que ce qui a été
peint/collé), et **active/commite automatiquement** le mode Sélection (retour visuel =
hachures diagonales mobiles hors zone, prêt à peindre immédiatement).

**Pour ajuster ensuite** : tap-and-hold sur le bouton *Selection* recharge le masque et rouvre
la Selection toolbar (même mécanisme que *Reload Previous Selection* ci-dessus).

**Cas d'usage cité** : utile pour des effets de *feathering*.

**Actions disponibles depuis là** : Paint, Transform, copy, feather, clear, et plus.

**Usage** : Très utile pour appliquer un effet (couleur, ajustement) uniquement là où un
calque a du contenu peint, sans toucher aux zones transparentes — ex. recolorer un calque de
traits sans affecter le fond transparent autour. Le raccourci 2-doigts est le geste le plus
rapide de toute la section Selections.

**Effet des réglages** : N/A (sélectionne tout le peint, respecte la transparence — pas de
seuil réglable, contrairement à Automatic).

**Images** : `[icône geste 1-finger]`

---

### Settings — .../selections/selections-settings

#### Selection Mask Visibility

**Technique** : Seul réglage de la page. Chemin : **Actions → Prefs**, slider situé « à
mi-hauteur du menu » (« Halfway down the menu »). Contrôle la **force/opacité du motif de
masque** de sélection (les hachures) — rend le masque **plus ou moins translucide**. Aucune
plage numérique précisée dans le texte (pas de %). **Conseil du manuel** : garder une
sélection active pendant l'ajustement pour prévisualiser le changement en temps réel.

**Usage** : À ajuster une seule fois selon la préférence visuelle de l'artiste (certains
trouvent les hachures trop discrètes sur un fond sombre, d'autres les trouvent gênantes sur
un fond clair/détaillé) — pas un geste répété en cours de dessin.

**Effet des réglages** : Slider sans plage chiffrée précisée dans le manuel ; en pratique,
translucidité basse = motif de masque très visible (utile sur fond clair ou peu contrasté) ;
translucidité haute = motif quasi invisible (utile pour juger le rendu final sans être
distrait par le masque, tout en gardant la sélection active).

**Images** : `selections/selections-settings/01-selections-settings.jpg`, `[icône geste left-point]`

---

## Transform — https://help.procreate.com/procreate/handbook/transform

### Overview (résumé de section)

**Technique** : « Stretch, move, and manipulate any part of your image for fast and easy
edits. » 7 vignettes de section : Interface and Gestures, Freeform, Uniform, Distort, Warp,
Snapping, Interpolation — chacune avec sa phrase-résumé et un bouton **See section**.

---

### Interface and Gestures — .../transform/transform-interface-gestures

> Avertissement du manuel (**Heads Up**) : *en 3D Painting*, l'interface et les gestes de
> Transform sont **différents** de ceux en 2D — voir la page *Transform* de la section 3D
> (hors périmètre, cf. fin de document).

#### Transform Button

**Technique** : Barre de menu du haut, icône **flèche** (arrow symbol). Tap → sélectionne
automatiquement **tout le contenu du calque courant** et ouvre la Transform toolbar.

**Usage** : Point d'entrée systématique avant toute manipulation géométrique (déplacer,
redimensionner, pivoter) — sélectionne tout le calque courant automatiquement, donc si on
veut transformer seulement une partie, il faut D'ABORD faire une Sélection puis Transform.

**Effet des réglages** : N/A.

**Images** : `transform/transform-interface-gestures/01-transform-interface-gestures.jpg`

#### Bounding Box

**Technique** : Sélection automatique matérialisée par une boîte aux **bords tiretés
mobiles** (moving dashed lines), dimensionnée exactement à la largeur/hauteur du contenu.
Glisser **dedans ou dehors** déplace le contenu ; **pinch dedans** = scale.

**Usage** : Sert de repère visuel de la zone affectée — vérifier avant de commencer qu'elle
correspond bien au contenu voulu (elle épouse exactement les pixels peints, pas le calque
entier s'il est plus grand).

**Effet des réglages** : N/A.

**Images** : `transform/transform-interface-gestures/02-transform-interface-gestures.jpg`

#### Transformation Nodes

**Technique** : Petites poignées **bleues**, aux **milieux des côtés** et aux **coins** de la
bounding box. Glisser un **nœud milieu** étire/écrase selon un seul axe ; glisser un **nœud
coin** redimensionne **les deux axes à la fois** (méthode la plus rapide).

**Usage** : Utiliser un nœud milieu pour un ajustement fin sur un seul axe (ex. élargir juste
la largeur d'une bulle de dialogue) ; utiliser un nœud coin pour un redimensionnement global
rapide (ex. agrandir un personnage entier).

**Effet des réglages** : N/A (le comportement dépend du MODE actif — Freeform/Uniform/
Distort/Warp — pas d'un réglage propre au nœud).

**Images** : `[icône geste 1-finger]`

#### Bounding Box Adjust Node

**Technique** : Unique nœud **jaune**, sous la sélection. Le glisser **pivote la bounding box
elle-même** (pas le contenu) autour de son propre milieu, avec ajustement automatique au
mieux de la sélection. Un **lecteur d'angle en temps réel** apparaît pendant le geste. Permet
ensuite de transformer le contenu depuis n'importe quel angle via les nœuds Rotation/
Transformation.

**Usage** : Utile quand le sujet à transformer est lui-même incliné dans l'image (ex. un
panneau vu en perspective) — pivoter d'abord la boîte pour l'aligner avec le sujet rend
ensuite les redimensionnements avec les nœuds standards beaucoup plus prévisibles (sans lui,
redimensionner un objet incliné le déformerait de travers).

**Effet des réglages** : N/A (rotation de la boîte, pas du contenu — sert d'outil
préparatoire).

**Images** : `transform/transform-interface-gestures/04-transform-interface-gestures.jpg`

#### Scale Read-out

**Technique** : Lecture automatique (overlay texte) de **largeur × hauteur en pixels**,
affichée pendant qu'on glisse un nœud de Transformation. Purement informatif, pas interactif
en tant que tel (voir *Numeric input* pour la saisie).

**Usage** : Se fier à cette lecture pour reproduire une taille précise sur plusieurs éléments
similaires (ex. garder la même largeur pour une série de fenêtres identiques) sans ouvrir la
saisie numérique à chaque fois.

**Effet des réglages** : N/A (affichage seul).

#### Snapping (dans Interface and Gestures)

**Technique** : Toggle on/off via le bouton *Snapping*. Quand actif : **lignes bleues**
(alignement avec d'autres calques) et **lignes jaunes** (alignement avec les axes/centre du
canvas). Contient aussi *Magnetics* (verrouillage sur un axe au choix). Renvoi vers la page
dédiée *Snapping*.

**Usage** : Activer quand on aligne plusieurs éléments entre eux (mise en page, grille
d'icônes) ; désactiver pour un geste libre totalement organique où l'alignement automatique
gênerait (positionner des feuilles éparses de façon naturelle, par exemple).

**Effet des réglages** : N/A ici (détaillé sur la page Snapping dédiée).

**Images** : `[icône geste brush-library]` (illustration générique de comportement)

#### Rotation Node

**Technique** : Unique nœud **vert**, au-dessus de la sélection. Le glisser fait pivoter le
**contenu** (pas la boîte) autour de son propre milieu. **Lecture d'angle en temps réel**
pendant l'ajustement.

**Usage** : Pour une rotation approximative rapide au doigt ; pour une valeur exacte (aligner
sur un angle précis d'un schéma), préférer la saisie numérique (tap sur le nœud vert).

**Effet des réglages** : N/A (rotation continue, sans pas fixe — contrairement à Rotate 45°).

#### Transformation Methods (les 4 modes)

**Technique** : Barre du bas, 4 boutons, défaut = **Freeform** à l'activation :
- **Freeform** : étire/écrase sans conserver le ratio d'origine (ex : rendre plus haut sans
  changer la largeur).
- **Uniform** : conserve le ratio d'origine automatiquement.
- **Distort** : crée un effet de perspective ; glisser un nœud coin agrandit/réduit cette
  partie de l'image ; glisser un nœud central cisaille (*shear*/incline) le contenu.
- **Warp** : applique un **maillage (mesh)** à la sélection ; déplacement des nœuds internes
  ou externes pour un effet 3D, jusqu'à **replier une partie de l'image sur elle-même**.

**Usage** : Choisir Freeform pour étirer volontairement un élément (texte façon « cartoon »,
élément comprimé) ; Uniform pour redimensionner un personnage/objet sans le déformer ;
Distort pour poser un élément 2D sur une surface en perspective (une affiche sur un mur
incliné) ; Warp pour un drapeau qui flotte ou un tissu qui se plie.

**Effet des réglages** : Freeform = les 2 axes X/Y sont totalement indépendants (déformation
possible). Uniform = les 2 axes sont toujours liés (jamais de déformation, seulement une mise
à l'échelle globale). Distort = déplace les 4 coins indépendamment (simule une perspective à
un point de fuite implicite). Warp = grille de points de contrôle, effet local bien plus
riche mais aussi bien plus lent à régler finement.

#### Flip

**Technique** : Boutons **Flip Horizontal** / **Flip Vertical** dans la Transform toolbar —
raccourcis instantanés.

**Usage** : Corriger rapidement un personnage dessiné dans le mauvais sens, ou dupliquer +
Flip pour créer une symétrie (ex. les deux ailes d'un papillon).

**Effet des réglages** : N/A (binaire, aucune valeur).

#### Rotate

**Technique** : Bouton **Rotate 45°** — rotation en incréments fixes de 45° dans le sens
horaire, à chaque tap.

**Usage** : Pour une rotation exacte à 45/90/135/180° (répéter le tap) — orienter un élément
décoratif de façon régulière sans avoir à viser un angle précis au doigt.

**Effet des réglages** : N/A (incrément fixe, pas réglable).

#### Fit to Screen

**Technique** : Mise à l'échelle instantanée pour remplir le canvas, **2 comportements**
selon l'état de *Magnetics* — les deux préservent le ratio d'aspect (jamais de déformation) :
- **Avec Magnetics** : couverture **maximale** — peut déborder du canvas ; au commit, le
  débordement est **rogné** (cropped).
- **Sans Magnetics** : agrandissement maximal **sans rogner** — peut laisser un espace vide
  horizontal ou vertical sur les bords.

**Usage** : Avec Magnetics ON quand on veut remplir tout le cadre quitte à perdre un peu de
bord (une texture de fond qui doit couvrir tout le canvas) ; Magnetics OFF quand on veut voir
l'intégralité du sujet sans aucune perte (une image de référence qu'on veut voir en entier).

**Effet des réglages** : Avec Magnetics = priorité à la couverture totale, accepte de rogner
le débordement. Sans Magnetics = priorité à la préservation intégrale du contenu, accepte des
bandes vides sur les bords.

#### Interpolation (résumé, détaillé sur sa propre page)

**Technique** : Icône **ronde**, 2ᵉ en partant de la droite dans la barre Transform. Défaut =
**Nearest** (Nearest Neighbor). Tap → propose **Nearest Neighbor / Bilinear / Bicubic**.
L'**icône graphique reste identique** quel que soit le mode ; seul le **libellé texte**
change pour refléter le mode actif.

**Note qualité** (astuce du manuel) : le libellé change mais le glyphe non.

**Usage / Effet des réglages** : cf. détail complet sur la page *Interpolation* dédiée
plus bas.

#### Reset

**Technique** : Bouton **Reset** — annule **tous** les changements faits depuis l'entrée en
Transform, retour à l'état d'origine. Distinct de l'Undo standard :
- **Two-finger tap** = Undo du dernier ajustement seul ; **three-finger tap** = Redo.
- Réglage **« Simplified Undos »** (dans Settings) : activé par défaut → à la sortie de
  Transform, **toutes** les actions de la session Transform sont **compressées en une seule
  étape d'undo**. Désactivé → Procreate mémorise **chaque étape individuellement**, undoable
  une par une même après avoir validé toute la transformation.

**Usage** : Pour abandonner complètement une session Transform ratée (plusieurs ajustements
successifs qui ont fini par tout déformer) sans avoir à faire plusieurs Undo successifs.

**Effet des réglages** : Simplified Undos activé (défaut) = un seul Undo après sortie de
Transform annule TOUTE la session d'un coup — pratique pour annuler rapidement une
transformation ratée dans son ensemble. Désactivé = chaque micro-étape reste annulable
séparément même après le commit — utile pour une transformation complexe où on veut revenir
« juste avant la dernière rotation » sans perdre le redimensionnement fait juste avant.

#### Numeric input — Freeform and Uniform Transform

**Technique** : Taper un **nœud coin ou côté (bleu)** de la bounding box invoque un **clavier
numérique iOS**.
- **Uniform** : garder l'icône **chaînon (Link)** entre X et Y **connectée** → saisir une
  seule valeur en pixels lie les deux dimensions.
- **Freeform** : taper l'icône **Link** pour la **délier** → saisir largeur et hauteur en
  pixels indépendamment.
- **Contrainte** : valeurs exprimées en **pixels entiers uniquement**, pas de décimales.

**Usage** : Utiliser dès qu'une dimension EXACTE est nécessaire (respecter un format
d'impression, aligner deux éléments à la même largeur en pixels) — le geste tactile seul ne
garantit jamais une valeur pixel-perfect.

**Effet des réglages** : Icône Link connectée = une seule valeur saisie redimensionne les 2
axes proportionnellement (résultat = Uniform même si on est visuellement en mode Freeform).
Icône délink = les 2 valeurs (largeur/hauteur) sont indépendantes, donc déformation possible
même via la saisie numérique.

#### Numeric input — Rotate an object using numeric input

**Technique** : Taper le **nœud vert (Rotation)** invoque un clavier numérique pour saisir un
**angle exact en degrés**. **Positif = rotation vers la gauche** ; **négatif = rotation vers
la droite** (convention explicite, à l'inverse de l'intuition trigonométrique standard). Les
**décimales sont acceptées** ici (contrairement aux pixels).

**Usage** : Pour un angle exact requis par un schéma technique ou une contrainte de
composition précise (ex. aligner un élément à 22,5° pour un motif régulier).

**Effet des réglages** : Positif = rotation vers la gauche ; négatif = vers la droite —
convention à retenir car contre-intuitive. Décimales acceptées ici (contrairement aux valeurs
en pixels).

#### Gestures — Move / Scale / Nudge / Commit

**Technique** :
- **Move** : glisser un doigt **dedans ou dehors** de la bounding box.
- **Scale** : *pinch* **dedans** la boîte = scale à ratio uniforme du **contenu** ; *pinch*
  **dehors** = scale/rotation du **canvas** lui-même. **Maintenir le bouton Transform**
  pendant le pinch **inverse ce comportement** (dedans agit alors sur le canvas, dehors sur le
  contenu).
- **Nudge** : tap **hors** de la boîte dans une direction = déplacement du contenu par petits
  incréments ; fonctionne en **Freeform, Uniform et Distort**. Plus le zoom est **serré**, plus
  l'incrément est **petit** (précision proportionnelle au niveau de zoom).
- **Commit** : retaper le bouton **Transform** valide et quitte le mode.

**Usage** : Le pinch dedans/dehors + maintien du bouton Transform pour inverser est un
raccourci à mémoriser tôt : il évite de sortir de Transform juste pour repositionner la vue
du canvas. Le Nudge (tap hors boîte) est idéal pour un ajustement fin de dernier moment,
d'autant plus précis qu'on est zoomé.

**Effet des réglages** : L'incrément du Nudge est implicitement lié au zoom courant — zoomer
avant un Nudge donne plus de précision (pas de réglage numérique direct de la valeur
d'incrément).

**Images** : `transform/transform-interface-gestures/01-transform-interface-gestures.jpg`,
`transform/transform-interface-gestures/02-transform-interface-gestures.jpg`,
`[icône geste 1-finger]`, `transform/transform-interface-gestures/04-transform-interface-gestures.jpg`,
`[icône geste brush-library]`, `[icône geste left-point]`

---

### Freeform — .../transform/transform-freeform

#### Move

**Technique** : Glisser un doigt n'importe où (dedans/dehors de la boîte). **Astuce** : taper
hors de la boîte nudge par incréments.

**Usage** : cf. généralités (Transform → Interface and Gestures → Gestures — Move).

**Effet des réglages** : N/A.

**Images** : `transform/transform-freeform/01-transform-freeform.jpg`, `[icône geste 1-finger]`

#### Snapping (rappel dans Freeform)

**Technique** : Toggle via bouton *Snapping* de la Transform toolbar. Lignes **bleues**
(autres calques) / **jaunes** (quadrants + centre du canvas). Contient *Magnetics* (verrou
d'axe défini par l'utilisateur). Renvoi vers la page *Snapping*.

**Usage** : cf. page *Snapping* dédiée pour le détail des réglages.

**Effet des réglages** : N/A ici.

**Images** : `transform/transform-freeform/03-transform-freeform.jpg`

#### Non-Uniform Transform

**Technique** : En mode Freeform, étirer le calque **dans n'importe quelle direction sans
conserver le ratio d'origine** (ex : carré → rectangle en tirant un seul côté). **Glisser un
nœud bleu** (n'importe lequel) démarre la transformation ; **l'image s'ancre au nœud
opposé**. **Glisser un nœud coin** = transformation horizontale **et** verticale
simultanément (résultat le plus rapide).

**Usage** : Cas d'usage typique : étirer un texte pour l'adapter à un espace de mise en page
sans changer sa hauteur, ou aplatir volontairement un objet pour un effet comique. Toujours
vérifier après coup si la déformation reste « lisible » (un visage trop étiré perd son
réalisme).

**Effet des réglages** : Nœud milieu = un seul axe affecté (déformation contrôlée sur une
seule dimension) ; nœud coin = les 2 axes en même temps (déformation globale plus rapide mais
moins précise sur un seul axe).

**Images** : `transform/transform-freeform/04-transform-freeform.jpg`

#### Uniform Transform (raccourci depuis Freeform)

**Technique** : Sans changer de mode, un raccourci permet de **scaler en conservant le ratio
d'origine** tout en restant dans le mode Freeform (bascule ponctuelle implicite).

**Usage** : Pratique quand on est en Freeform mais qu'on a besoin ponctuellement d'un
redimensionnement proportionnel sans changer de mode — évite l'aller-retour dans la barre
d'outils.

**Effet des réglages** : N/A (identique au comportement du mode Uniform, ponctuellement).

**Images** : `transform/transform-freeform/05-transform-freeform.jpg`

#### Quick Scale (transform from middle)

**Technique** : **Pinch dedans** la bounding box = scale **uniforme**. **Ancrage exact au
milieu** de la boîte : le contenu grandit/rétrécit depuis ce point central.

**Usage** : Le geste le plus rapide pour un redimensionnement global centré (ex. agrandir
légèrement un élément déjà bien centré sans avoir à viser un nœud précis).

**Effet des réglages** : N/A (ancrage toujours au centre géométrique de la boîte, pas
réglable).

**Images** : `transform/transform-interface-gestures/04-transform-interface-gestures.jpg`,
`[icône geste brush-library]`

---

### Uniform — .../transform/transform-uniform

#### Move

**Technique** : *Touch and drag* n'importe où (dedans/dehors de la boîte).

**Usage** : cf. généralités.

**Effet des réglages** : N/A.

**Images** : `transform/transform-uniform/01-transform-uniform.jpg`, `[icône geste 1-finger]`

#### Snapping (rappel)

**Technique** : Identique à Freeform (lignes bleues/jaunes, Magnetics, renvoi à *Snapping*).

**Usage** : cf. page *Snapping* dédiée.

**Effet des réglages** : N/A.

**Images** : `transform/transform-uniform/03-transform-uniform.jpg`

#### Uniform Transform — Quick Scale (transform from middle)

**Technique** : *Pinch* dedans la boîte = scale uniforme, **ancrage au milieu exact** de la
boîte (grandit/rétrécit depuis le centre).

**Usage** : cf. Freeform → Quick Scale (identique).

**Effet des réglages** : N/A.

**Images** : `transform/transform-freeform/04-transform-freeform.jpg`,
`transform/transform-interface-gestures/04-transform-interface-gestures.jpg`,
`[icône geste brush-library]`

#### Uniform Transform — Nodes (transform from corners or sides)

**Technique** : Glisser **n'importe quel nœud coin ou côté** de la bounding box = scale
**uniforme** (ratio préservé automatiquement, contrairement à Freeform). **Ancrage au nœud
opposé** : le contenu grandit/rétrécit depuis ce point.

**Usage** : Méthode à privilégier dès qu'on veut absolument préserver le ratio d'un élément
(un logo, une photo importée) tout en contrôlant précisément le point d'ancrage (garder un
coin fixe pendant qu'on agrandit depuis l'autre).

**Effet des réglages** : N/A (ancrage au nœud opposé, contrairement au Quick Scale qui ancre
au centre — à choisir selon qu'on veut garder un point fixe précis ou le centre).

**Images** : `transform/transform-uniform/07-transform-uniform.jpg`

---

### Distort — .../transform/transform-distort

#### Move

**Technique** : Glisser un doigt n'importe où (dedans/dehors). Astuce : tap hors boîte pour
nudger par incréments.

**Usage** : cf. généralités.

**Effet des réglages** : N/A.

**Images** : `transform/transform-distort/01-transform-distort.jpg`, `[icône geste 1-finger]`

#### Distort

**Technique** : Tap le bouton **Distort** → glisser **n'importe quel nœud coin** crée une
perspective instantanée en manipulant les coins **indépendamment** (simule de regarder un
objet « droit devant » puis de l'incliner en angle fuyant, pour mimer une surface 3D).

**Raccourci depuis Freeform** : *press-and-hold* un nœud coin en mode Freeform → notification
**« Distort »** en haut de l'écran → mode Distort actif **tant que le doigt reste posé** ;
relâcher revient à Freeform.

**Usage** : Cas d'usage typique : plaquer une texture/affiche sur une surface vue en
perspective (un poster sur un mur incliné, une étiquette sur une boîte) — glisser chaque coin
pour faire correspondre les 4 angles à la perspective réelle de la scène.

**Effet des réglages** : Chaque coin est indépendant — plus l'écart entre les 4 coins est
important, plus l'effet de perspective/profondeur simulé est prononcé. Un déplacement
symétrique des 2 coins d'un même côté donne un effet de bascule (tilt) plutôt qu'une vraie
perspective à point de fuite.

**Images** : `transform/transform-distort/03-transform-distort.jpg`

#### Shear

**Technique** : Bouton **Distort** actif → glisser **n'importe quel nœud latéral** (côté)
incline/crée de la profondeur (cisaillement). **Magnetics activé** restreint ce mouvement à
**un seul axe**.

**Usage** : Pour incliner un objet sans changer sa taille apparente (simuler une ombre
portée simplifiée, incliner du texte en italique fait main). Activer Magnetics pour garder
l'inclinaison parfaitement horizontale ou verticale sans dérive accidentelle.

**Effet des réglages** : L'amplitude du glissé du nœud latéral détermine l'angle de
cisaillement — un petit glissé = inclinaison subtile, un grand glissé = inclinaison
prononcée façon fausse perspective.

**Images** : `transform/transform-distort/04-transform-distort.jpg`

---

### Warp — .../transform/transform-warp

#### Warp Mesh

**Technique** : Tap bouton **Warp** → la bounding box adopte une **bordure pleine** (au lieu
des tirets mobiles des autres modes — signalétique dédiée). À l'intérieur : un **maillage
(mesh)** en grille superposé au contenu, façon filet. Glisser les **coins, côtés ou points
internes** déforme n'importe quelle partie du contenu dans n'importe quelle direction. On
peut glisser un **coin vers le milieu du mesh** pour **replier une partie de l'image sur
elle-même**.

**Usage** : Utiliser pour un effet organique impossible avec les 3 autres modes — un drapeau
qui ondule, un tissu drapé, une étiquette collée sur une bouteille (surface courbe).
Commencer par les déformations larges (coins/côtés) avant d'affiner avec les points internes.

**Effet des réglages** : Plus on déplace un point loin de sa position d'origine, plus la
déformation locale du maillage est marquée — des déplacements progressifs et voisins donnent
un résultat lisse ; des déplacements brusques et isolés créent des plis/angles visibles.

**Images** : `transform/transform-warp/01-transform-warp.jpg`, `[icône geste left-point]`

#### Node Control (superposition front/middle/back)

**Technique** : **Tap un nœud** invoque des **contrôles positionnels** : déplacer ce nœud
vers **front, middle ou back**. Ces positions déterminent si ce point du mesh **passe
au-dessus ou en dessous** d'autres parties (ordre de recouvrement local). **Sans invoquer ce
menu**, un nœud déplacé passe **au front par défaut**.

**Usage** : Indispensable dès que le Warp doit produire un repli (une manche qui s'enroule,
un ruban qui se noue) — sans régler l'ordre front/middle/back, les parties repliées
s'affichent dans le désordre (la partie censée être « dessous » apparaît par-dessus).

**Effet des réglages** : Front = ce point s'affiche toujours au-dessus des autres nœuds ;
Back = toujours en dessous ; Middle = position intermédiaire. Le choix doit suivre la logique
physique du pli qu'on simule.

**Images** : `transform/transform-warp/03-transform-warp.jpg`, `[icône geste 1-finger]`

#### Advanced Mesh

**Technique** : Bouton **Advanced Mesh** dans la Transform toolbar → invoque des nœuds
**supplémentaires à chaque intersection** de la grille du mesh, pour un contrôle fin
point-par-point plutôt qu'en glissant des sections entières.

**Usage** : À activer seulement quand la grille standard est trop grossière pour le détail
voulu (ex. un visage qui doit se déformer de façon très localisée) — sinon rester en mode
standard, plus rapide à manipuler.

**Effet des réglages** : Densité de points bien supérieure = contrôle plus fin mais bien plus
de nœuds à gérer un par un — compromis vitesse de réglage vs précision du résultat.

**Images** : `transform/transform-warp/05-transform-warp.jpg`

---

### Snapping — .../transform/snapping

#### Snapping (activer/désactiver)

**Technique** : Bouton **Snapping**, extrême gauche de la Transform toolbar → tap le bouton
→ tap le **toggle** à côté de « Snapping » pour activer ; retaper pour désactiver.
Effets une fois actif :
- **Lignes bleues** : aide à l'alignement avec **d'autres images** du canvas.
- **Lignes jaunes** : aide à l'alignement avec **le canvas lui-même**.
- Le calcul de snapping se base sur la **bounding box** du contenu.
- Les sliders **Distance** et **Velocity** (ci-dessous) n'affectent **que** Snapping — **aucun
  effet sur Magnetics**, fonctionnalité indépendante.

**Usage** : Activer pour composer une mise en page avec alignements (grille de vignettes de
BD, icônes d'interface) ; désactiver pour un placement libre et organique.

**Effet des réglages** : N/A (binaire).

**Images** : `transform/snapping/01-snapping.jpg`

#### Distance

**Technique** : Slider en **pixels**, contrôle la distance à laquelle un objet/guide doit se
trouver avant l'accroche. Deux bornes explicites :
- **1 (Distance)** : accroche seulement à **1 pixel** de distance d'un point d'alignement
  (ex : axe central horizontal) — nécessite une précision quasi parfaite avant d'accrocher.
- **50 (Distance)** : le contenu **« saute »** (jump) et s'accroche à tout guide/objet dans un
  rayon de **50 pixels** — l'objet peut être assez loin avant d'accrocher.

**Usage** : Réduire la valeur pour un alignement de précision (mise en page technique, grille
stricte) où l'on ne veut PAS que ça accroche trop tôt et gêne un positionnement voisin voulu
légèrement décalé. Augmenter pour un alignement « généreux » quand on travaille vite et qu'on
veut que ça accroche même en visant approximativement.

**Effet des réglages** : 1 px = accroche seulement quasi pixel-parfait (le plus prévisible,
le moins intrusif). 50 px = accroche de loin, pratique mais peut « voler » le positionnement
si deux guides sont proches l'un de l'autre.

#### Velocity

**Technique** : Slider contrôlant le **seuil de vitesse** de déplacement en dessous duquel
les guides d'accroche s'activent. Valeurs :
- **None** : le contenu glisse librement, **aucun guide** ne s'active jamais.
- **Valeur basse** : les guides ne s'activent que si le déplacement est **lent**.
- **Max Velocity** : les guides s'activent **quelle que soit la vitesse**, sauf déplacement
  très rapide (« unless you are moving it quickly »).

**Conseil du manuel** : expérimenter Distance + Velocity ensemble pour trouver la sensibilité
qui convient.

**Usage** : Mettre à None si l'accroche gêne pendant un geste de positionnement rapide (elle
ne se déclenche alors jamais) ; mettre à Max si on veut que l'accroche fonctionne presque
toujours, y compris pendant un ajustement rapide.

**Effet des réglages** : None = jamais de guide (mouvement toujours totalement libre, quelle
que soit la vitesse). Bas = les guides n'apparaissent que si on ralentit consciemment le
geste (contrôle fin voulu). Max = les guides apparaissent presque tout le temps, sauf
mouvement très rapide — le plus « collant ».

#### Magnetics

**Technique** : Toggle **indépendant** de Snapping (« a separate feature to Snapping »),
utilisable seul ou combiné. Activé, il permet de faire glisser/scaler le contenu **le long
d'un seul axe**. **Définir l'axe** : glisser (dedans ou dehors de la bounding box) dans une
direction quelconque — l'axe **tente de se verrouiller par incréments de 15°**.

**Astuce du manuel** : en glissant le long d'un axe, **maintenir un second doigt** posé sur le
canvas **verrouille le mouvement** de l'objet sur cet axe **uniquement**.

**Usage** : Activer pour garder un déplacement strictement horizontal ou vertical (aligner
plusieurs éléments sur une même ligne) sans les outils de snapping classiques ; combiner avec
un second doigt posé pour verrouiller fermement l'axe pendant tout le geste.

**Effet des réglages** : L'axe se verrouille par incréments de 15° — donc même un tracé
imprécis pour définir l'axe se cale automatiquement sur l'angle standard le plus proche (0°,
15°, 30°, 45°...), garantissant des alignements « propres » même avec un geste imparfait.

---

### Interpolation — .../transform/transform-interpolate

#### How Interpolation Works (concept général)

**Technique** : Analogie du manuel : un pixel rouge unique dans une grille, agrandi — la
grille reste la même mais le point rouge doit maintenant occuper **davantage de pixels** (2,
4, ou plus) ; Procreate doit **deviner** où placer ces nouveaux pixels et quelle valeur leur
donner pour remplir les vides créés par l'expansion. Ce calcul se répète pour **chaque pixel**
de l'image, y compris quand elle a été étirée, écrasée ou pivotée.

**Note qualité (Pro Tip)** : chaque redimensionnement relance le processus d'interpolation ;
après plusieurs passages, les bords peuvent se **dégrader et devenir flous** — analogie
explicite avec « faire une photocopie d'une photocopie d'une photocopie ». **Éviter de
transformer plusieurs fois la même zone.**

**Usage** : Comprendre ce concept aide à limiter les transformations répétées d'une même zone
(chaque passage dégrade un peu la netteté) — préférer combiner plusieurs ajustements en une
seule session Transform plutôt que valider puis re-transformer plusieurs fois de suite.

**Effet des réglages** : N/A (concept, pas un contrôle).

#### Interpolation Methods (sélecteur)

**Technique** : Icône **ronde**, 2ᵉ depuis la droite de la Transform bar. **Défaut = Bilinear**
(à noter : la page *Interface and Gestures* dit le défaut général est *Nearest* — divergence
entre les deux pages du manuel officiel, à signaler ; voir Note ci-dessous). Tap → 3 choix.
Le **libellé** de l'icône change selon le mode actif, le **glyphe graphique reste identique**.

**Usage** : Choisir la méthode AVANT de lancer une transformation qui va beaucoup
redimensionner (agrandissement important) — revenir dessus après coup ne rattrape pas un
résultat déjà dégradé, il faut refaire la transformation avec le bon réglage.

**Effet des réglages** : N/A (juste le sélecteur, effets détaillés ci-dessous par méthode).

**Images** : `transform/transform-interpolate/01-transform-interpolate.jpg`, `[icône geste 1-finger]`

#### Nearest Neighbor

**Technique** : Méthode la **plus simple et la plus rapide**. Ne considère **qu'un seul pixel
de chaque côté** du bord lors du calcul du résultat transformé. Peut donner un résultat
**crénelé/dentelé** (jagged). Recommandé pour une **transformation simple et unique, rapide**.

**Usage** : À privilégier pour du pixel art ou tout élément où l'on veut conserver des bords
parfaitement nets sans aucun flou (éviter que Procreate « invente » des teintes
intermédiaires) — aussi le choix le plus rapide en calcul.

**Effet des réglages** : Résultat le plus « brut » — pas de mélange de couleurs entre pixels
voisins, donc pas de flou, mais des bords en escalier (aliasing) visibles sur les diagonales/
courbes.

#### Bilinear

**Technique** : Considère une **zone de 2×2 pixels** entourant le point d'interpolation ;
calcule une **moyenne pondérée** des 4 pixels voisins. Traitement plus long que Nearest, mais
résultat généralement **plus lisse**.

**Usage** : Choix par défaut raisonnable pour la plupart des transformations d'illustrations
classiques (ni pixel art, ni photo très détaillée) — bon compromis vitesse/qualité.

**Effet des réglages** : Moyenne pondérée sur 4 pixels voisins — lisse les bords sans trop
ramollir les détails, plus doux que Nearest mais plus net que Bicubic.

#### Bicubic

**Technique** : Considère une zone de **16 pixels environnants (4×4)**, en donnant **plus
d'importance** aux pixels les plus proches du bord. La plus **lente** des trois méthodes, mais
offre le résultat **le plus lisse et le plus précis**.

**Usage** : À privilégier pour un agrandissement important d'une photo importée ou d'un
élément détaillé, où l'on veut minimiser le crénelage au prix d'un léger ramollissement.

**Effet des réglages** : Moyenne pondérée sur 16 pixels voisins — le plus lisse des 3, mais
peut rendre l'image visiblement plus « molle »/floue si on l'utilise sur un élément qui doit
rester très net (texte, lignes fines).

**Images** : `transform/transform-interpolate/03-transform-interpolate.jpg`

> **Note de cohérence du manuel** : la page *Interpolation* affirme un défaut **Bilinear**,
> tandis que la page *Interface and Gestures* de Transform affirme un défaut **Nearest**.
> Les deux pages sont sinon identiques sur la description des 3 méthodes ; possible
> incohérence éditoriale du manuel officiel plutôt qu'une erreur d'extraction (vérifié dans
> le HTML brut des deux pages).

---

## Adjustments — https://help.procreate.com/procreate/handbook/adjustments

### Overview (résumé de section)

**Technique** : « Polish your artwork to perfection with professional image effects... ».
12 vignettes de section, dans l'ordre du manuel : Interface & Gestures, Color Adjustments,
Blur, Noise, Sharpen, Bloom, Glitch, Halftone, Chromatic Aberration, Liquify, Clone — chacune
avec sa phrase-résumé + bouton **See section**.

---

### Interface & Gestures — .../adjustments/adjustments-interface

#### Adjustments Button

**Technique** : Barre de menu du haut, icône **baguette magique** (magic wand). Tap → ouvre le
menu *Adjustments*.

**Usage** : Point d'entrée systématique, quel que soit l'effet visé ensuite.

**Effet des réglages** : N/A.

**Images** : `adjustments/adjustments-interface/01-adjustments-interface.jpg`, `[icône geste 1-finger]`

#### Adjustments Menu (structure générale)

**Technique** : Menu divisé en **deux types** : **Adjustments** (couleur) et **Filters**
(manipulation de pixels/effets spéciaux). Le menu dédie sa **moitié haute** à 4 outils de
couleur, sa **moitié basse** à 11 filtres. Tap un outil → activation ; puis application via la
barre du bas (Adjustments) ou via gestes à l'écran (Filters). **Une adjustment activée
affecte le calque primaire courant.**

**Usage** : Se repérer entre les 4 outils couleur (haut) pour une correction globale de
l'image, et les 11 filtres (bas) pour des effets spéciaux/texture — ne pas confondre les deux
familles quand on cherche un réglage précis.

**Effet des réglages** : N/A (structure, pas un contrôle).

**Images** : `adjustments/adjustments-interface/03-adjustments-interface.jpg`

#### Layer and Pencil Filters (les 2 modes d'application)

**Technique** : Deux modes globaux, applicables à (presque) tous les outils du menu :
- **Layer Filters** : applique sur **tout le calque/l'image**.
- **Pencil Filters** : « peint » l'effet au pinceau sur une **partie** de l'image, **avec
  l'Apple Pencil uniquement** (Heads Up : pas disponible au doigt).

**Bascule** : petit **triangle** à côté du **%** dans la barre du haut → révèle le choix
Layer/Pencil. **Exception documentée** : **Liquify** et **Clone** n'affichent **pas** ces
boutons et passent directement en mode Layer (ils n'existent qu'en Layer).

**Retour visuel du mode Pencil** : une **icône sparkle (étincelle)** apparaît sur l'icône
pinceau en haut du canvas. On peut **toujours changer de brosse** en mode Pencil Filter — la
brosse peint alors l'effet choisi au lieu de peinture classique. **Pencil Filters fonctionne
aussi avec Smudge et Erase** pour estomper/gommer localement l'effet peint (sparkle affiché
sur ces icônes également en ce cas).

**Astuce du manuel** : on peut basculer Layer↔Pencil à tout moment — ex. appliquer sur toute
l'image en Layer, puis retoucher localement en Pencil.

**Usage** : Utiliser Layer pour une correction globale rapide (corriger la balance des
couleurs de toute une illustration) ; basculer en Pencil pour une retouche localisée
(assombrir seulement le coin d'une image, ajouter du bruit seulement sur un objet précis) —
geste typique : appliquer d'abord en Layer pour la base, puis re-rentrer dans le même effet
en Pencil pour renforcer localement une zone. Vérifier l'icône sparkle avant de peindre pour
éviter de peindre une couleur par erreur en pensant appliquer un filtre.

**Effet des réglages** : Layer = effet uniforme sur 100 % du calque, intensité contrôlée par
le geste de glissé/slider habituel. Pencil = l'intensité de l'effet à un endroit donné dépend
EN PLUS de la pression du Pencil et du nombre de passages du pinceau à cet endroit (comme une
brosse classique) — donc un même % de base peut donner un résultat très différent selon la
pression et le nombre de passages.

**Images** : `adjustments/adjustments-interface/04-adjustments-interface.jpg`,
`adjustments/adjustments-interface/05-adjustments-interface.jpg`

#### Les 4 Adjustments (résumé, chacun détaillé sur sa page dédiée)

**Technique** : Hue/Saturation/Brightness (sliders simples), Color Balance (sliders +
Highlights/Midtones/Shadows), Curves (graphe + histogramme), Gradient Map (dégradés
préréglés/personnalisés).

**Usage / Effet des réglages** : cf. détail complet page *Color Adjustments* ci-dessous.

#### Les 11 Filters (résumé, chacun détaillé sur sa page dédiée)

**Technique**, dans l'ordre du manuel : Gaussian Blur, Motion Blur, Perspective Blur, Noise,
Sharpen, Bloom, Glitch, Halftone, Chromatic Aberration, Liquify, Clone.

**Usage / Effet des réglages** : cf. détail complet par page dédiée ci-dessous.

#### Adjustments Actions

**Technique** : **Taper le canvas** pendant une Adjustment/Filter ouvre le menu contextuel
**Adjustment Actions**, **5 options** :
- **Preview** : bascule l'aperçu on/off de tous les changements.
- **Apply** : applique tous les changements, **reste** dans l'interface.
- **Reset** : réinitialise tous les changements, **reste** dans l'interface.
- **Undo** : annule le **dernier** changement, **reste** dans l'interface.
- **Cancel** : annule **tous** les changements et **sort** de l'interface.

**Workflow explicite du manuel** : taper **Apply** pour valider ce qu'on veut garder, puis
**Cancel** pour sortir des Adjustments (Cancel après Apply ne défait pas ce qui a été
appliqué — seule la session courante non-appliquée est abandonnée).

**Usage** : Le workflow recommandé est Apply (pour garder ce qu'on aime) puis Cancel (pour
sortir) plutôt que de sortir directement — cela évite de perdre par erreur un réglage non
validé si on ferme trop vite. Utiliser Preview on/off pour comparer rapidement avant/après
sans annuler le travail en cours. Utiliser Undo pour revenir sur le dernier geste seulement
(ex. le dernier coup de pinceau Pencil Filter) sans perdre tout le reste de la session.

**Effet des réglages** : N/A (actions de contrôle du workflow, pas de valeurs).

---

### Color Adjustments — .../adjustments/adjustments-color

#### Hue, Saturation, Brightness (HSB)

**Technique** : Accès *Adjustments → Hue, Saturation, Brightness*. **3 sliders** :
- **Hue** : teinte globale de l'image, slider = spectre complet de toutes les teintes
  disponibles.
- **Saturation** : gauche = désature vers le gris, droite = couleur la plus vive possible.
- **Brightness** : clarté/obscurité générale de l'image.

Aucune plage numérique précisée dans le texte (pas de bornes % explicites pour ces 3 sliders
sur cette page). **Validation** : retaper l'icône Adjustments (commit + sortie) OU taper le
canvas → Adjustment Actions → **Apply** (reste dans l'outil).

**Usage** : Premier réflexe pour une correction rapide d'ambiance (rendre une scène plus
chaude/froide, plus saturée/désaturée) sans passer par des outils plus complexes (Curves,
Color Balance). Typique en fin de dessin pour « resserrer » l'harmonie générale des couleurs.

**Effet des réglages** : Hue décale TOUTES les teintes du calque uniformément le long du
cercle chromatique (ex. transformer un feuillage vert en feuillage bleu/violet en un geste)
— ne change ni la saturation ni la luminosité relative, seulement la teinte de base.
Saturation : vers le gris = ambiance désaturée/triste/vintage ; vers le vif = couleurs pop/
saturées. Brightness : plus sombre = ambiance dramatique/nocturne ; plus clair = ambiance
légère/surexposée. Les 3 sont indépendants — on peut par exemple assombrir sans désaturer.

**Images** : `adjustments/adjustments-color/01-adjustments-color.jpg`,
`adjustments/adjustments-color/02-adjustments-color.jpg`

#### Color Balance

**Technique** : Accès *Adjustments → Color Balance*. Principe : les couleurs écran = mélange
de 3 primaires (R/G/B), combinables en plus de 16 millions de teintes. **3 sliders appariés**,
chaque couleur avec sa complémentaire opposée : **Red↔Cyan, Green↔Magenta, Blue↔Yellow**.
Glisser à **droite** = pousse vers Red/Green/Blue ; à **gauche** = pousse vers
Cyan/Magenta/Yellow.

**Boutons de plage tonale** : **Shadows / Midtones / Highlights** — sélectionnent quelle
partie de l'image (zones sombres / moyennes / claires) reçoit le changement de couleur.
**Midtones est sélectionné par défaut** à l'ouverture (« best way to achieve even color
adjustment » selon le Pro Tip).

**Usage** : Préféré à HSB quand on veut une correction plus fine et sélective (réchauffer
seulement les ombres d'un portrait sans toucher les tons clairs) — typique en retouche
« cinématographique » (ombres teintées bleu, lumières teintées orange, par ex.).

**Effet des réglages** : Chaque slider R↔C / G↔M / B↔Y pousse le calque vers l'une ou l'autre
de ces 2 teintes complémentaires. Le choix de Shadows/Midtones/Highlights détermine SUR
QUELLE PLAGE TONALE l'effet des sliders s'applique — donc on peut, par exemple, pousser les
Shadows vers le bleu ET les Highlights vers le jaune en 2 passes successives (bouton
différent à chaque fois) pour un rendu « teal & orange » classique. Midtones par défaut
convient pour une correction générale homogène.

**Images** : `adjustments/adjustments-color/03-adjustments-color.jpg`

#### Curves

**Technique** : Accès *Adjustments → Curves*. Représente les valeurs tonales du calque comme
une **ligne droite sur un graphe**, que l'on courbe pour affecter la couleur/le contraste.

**Histogramme** : partie colorée du graphe = carte de répartition de chaque couleur dans
l'image et de sa quantité. **Superposition de canaux** : violet = rouge+bleu présents,
**blanc = les trois canaux actifs** simultanément à cet endroit.

**Nœuds** : glisser un nœud **vers le haut** = éclaircit, **vers le bas** = assombrit,
**gauche/droite** = affecte le contraste. **Jusqu'à 11 nœuds** au total. Suppression : tap le
nœud → tap **Delete**.

**Gamma et Channels** : par défaut, ajustement du **gamma global** = les 3 canaux R/G/B
simultanément. Tap **Red**, **Green** ou **Blue** pour isoler un canal et l'ajuster seul —
« practically limitless control » selon le manuel.

**Usage** : L'outil le plus puissant et le plus utilisé en retouche pro pour le contraste et
la couleur fine — typique pour créer un « S-curve » (assombrir les ombres, éclaircir les
hautes lumières) qui augmente le contraste perçu sans toucher les teintes moyennes. Utiliser
l'histogramme pour repérer où se trouve la majorité de l'information tonale avant de placer
un nœud, plutôt qu'au hasard.

**Effet des réglages** : Un nœud tiré vers le haut EN UN POINT PRÉCIS du graphe éclaircit
seulement les valeurs tonales autour de ce point (ex. tirer le point du milieu vers le haut
éclaircit les tons moyens sans toucher les ombres ni les hautes lumières, si les autres
nœuds les ancrent). Tirer vers le bas assombrit de la même façon localisée. Tirer un nœud
latéralement modifie le contraste local (rapprocher 2 nœuds sur l'axe horizontal = contraste
plus dur dans cette plage). Isoler un canal (Red/Green/Blue) permet des corrections
chromatiques très fines impossibles avec HSB (ex. retirer une dominante verte uniquement
dans les ombres en abaissant la courbe du canal Green sur la partie gauche du graphe).

**Images** : `adjustments/adjustments-color/04-adjustments-color.jpg`

#### Gradient Map

**Technique** : Accès *Adjustments → Gradient Map*. Analyse les **highlights/midtones/
shadows** de l'image et les **remplace (mappe)** par les couleurs d'un nouveau dégradé.

**Gradient Library** : **8 préréglages** — *Mystic, Breeze, Instant, Venice, Blaze, Neon,
Noir, Mocha*. Tap un préréglage pour l'assigner, ou **glisser latéralement** pour prévisualiser
le cycle des dégradés sur l'image en direct. **Touch-and-Hold** un préréglage → **Delete** ou
**Duplicate** ; **Touch-Hold-and-Drag** → réordonner dans la bibliothèque. **Touch-and-Hold le
symbole +** en haut du panneau → bouton **Restore defaults** (réinitialise la bibliothèque
aux dégradés d'origine).

**Créer un dégradé personnalisé** : tap **+** (coin sup. droit) ou éditer un dégradé déjà
sélectionné. Interface d'édition : le dégradé a **au moins 2 points de couleur** ; le côté
**gauche** affecte shadows/tons sombres, le côté **droit** affecte highlights/tons clairs.
- Tap un **Color Point** → color picker pour changer sa couleur.
- Tap n'importe où le long du dégradé **sans swatch existant** → ajoute un Color Point (**max
  12 points au total**, dont les 2 obligatoires aux extrémités).
- **Touch-and-Hold** un Color Point → le supprime.
- Tap le **titre** du Gradient Map → renommer ; **Done** pour l'enregistrer dans la
  bibliothèque.

**Recolor** : mentionné une seule fois dans la phrase d'introduction de la page (« Recolor
parts of your image with ease »), **sans section dédiée** développée sur cette page du manuel
(vérifié dans le HTML brut — absence confirmée, pas une troncature d'extraction).

**Usage** : Utilisé pour une stylisation forte et rapide (transformer un rendu réaliste en
ambiance « cinéma », « rétro » ou « néon » en un tap grâce aux 8 presets) plutôt qu'une
correction fine — typique pour un rendu d'illustration à effet immédiat ou une passe de
« mood » rapide à comparer entre plusieurs options (glisser latéralement pour prévisualiser
les 8 presets en direct). Créer un dégradé personnalisé quand aucun preset ne correspond à la
palette voulue (ex. la palette de marque d'un client).

**Effet des réglages** : Le dégradé remplace ENTIÈREMENT les couleurs d'origine par la rampe
choisie, en respectant la luminosité relative d'origine (un pixel sombre de l'original devient
la couleur du côté gauche/shadows du dégradé, un pixel clair devient la couleur du côté droit/
highlights). Ajouter des Color Points intermédiaires (jusqu'à 12) permet de contrôler des
tons moyens spécifiques plutôt qu'une simple interpolation à 2 couleurs.

**Images** : `adjustments/adjustments-color/05-adjustments-color.jpg`,
`adjustments/adjustments-color/06-adjustments-color.jpg`

---

### Blur — .../adjustments/adjustments-blur

> **Heads Up commun aux 3 flous** : aucun des 3 (Gaussian/Motion/Perspective) ne fonctionne en
> 3D Painting.

#### Gaussian Blur

**Technique** : Accès *Adjustments → Gaussian Blur*. **Touch Controls** : glisser
**droite/gauche** change la quantité de flou ; barre bleue **« Slide to adjust »** en haut
affiche le % appliqué. **Défaut = 0 %** (aucun flou). Droite = augmente, gauche = diminue.
Flou **uniforme** sur tout le calque actif (« soft, out-of-focus look »).

**Usage** : Pour un flou d'arrière-plan classique (faire ressortir un sujet net devant un
fond flou, comme une faible profondeur de champ photographique) ou adoucir une texture trop
bruitée.

**Effet des réglages** : 0 % = image intacte. Plus le % augmente, plus le flou est fort et
UNIFORME dans toutes les directions — au-delà d'un certain seuil, les formes deviennent
méconnaissables (utile pour un bokeh d'arrière-plan très prononcé, à éviter sur un sujet
qu'on veut garder lisible).

**Images** : `adjustments/adjustments-blur/01-adjustments-blur.jpg`, `[icône geste 1-finger]`

#### Motion Blur

**Technique** : Accès *Adjustments → Motion Blur*. Glisser **dans n'importe quelle direction**
(y compris diagonale) définit **à la fois** l'intensité et la **direction** du flou (flou
« streaky », effet de vitesse). Barre bleue « Slide to adjust », **défaut = 0 %**.

**Usage** : Pour simuler la vitesse (une voiture qui roule, un personnage qui court, un objet
qui tombe) — glisser dans la direction du mouvement supposé de l'objet, pas au hasard.

**Effet des réglages** : La direction du glissé DÉFINIT la direction du flou (pas seulement
son intensité) — un flou horizontal suggère un mouvement latéral, un flou diagonal suggère
une chute ou un mouvement oblique. Plus le glissé est long/le % élevé, plus la traînée de
flou est longue et le sujet devient flou/illisible.

**Images** : `adjustments/adjustments-blur/03-adjustments-blur.jpg`, `[icône geste left-point]`

#### Perspective Blur

**Technique** : Accès *Adjustments → Perspective Blur*. Un **disque** apparaît au centre de
l'écran = point d'origine du flou ; **déplaçable** à tout moment pendant le geste. Glisser à
droite **hors du disque** = augmente l'intensité ; à gauche = diminue. Barre bleue, défaut
**0 %**.

**2 modes (boutons du bas)** :
- **Positional** : le flou rayonne dans **toutes les directions** depuis le disque.
- **Directional** : le flou rayonne depuis **un seul côté** du disque ; en ce mode, le disque
  est **plus grand** et affiche une **flèche** indiquant la direction — flèche pivotable pour
  changer l'orientation du flou.

**Usage** : Pour un effet de zoom dramatique (comme un travelling rapide) centré sur un
point d'intérêt — Positional pour un effet radial classique (vitesse d'un objet qui fonce
vers/depuis la caméra), Directional pour un flou de balayage dans un seul sens depuis un
point (simuler un panoramique rapide de caméra).

**Effet des réglages** : Le disque définit le CENTRE de l'effet — le déplacer avant/pendant
permet de recentrer le flou sur le sujet réel de la composition (souvent pas le centre
géométrique de l'image). Le % contrôle l'intensité globale du flou radial/directionnel. En
Directional, la flèche définit en plus l'ANGLE du flou (à ne pas confondre avec Motion Blur
qui, lui, n'a pas de point d'origine fixe).

**Images** : `adjustments/adjustments-blur/05-adjustments-blur.jpg`,
`adjustments/adjustments-blur/06-adjustments-blur.jpg`

---

### Noise — .../adjustments/adjustments-noise

#### Touch Controls (intensité)

**Technique** : Accès *Adjustments → Noise*. Randomise luminosité/couleur des pixels du
calque. Glisser **droite/gauche** sur le canvas. Barre en haut titrée **« Noise »**, affiche
le %. **Défaut = 0 % Noise**. Droite = augmente, gauche = diminue.

**Usage** : Ajouter un grain léger en fin de dessin pour un rendu « texture film/vintage »
plutôt qu'un rendu numérique trop lisse — dose typiquement faible (quelques %) pour rester
subtil.

**Effet des réglages** : 0 % = aucun grain. Plus le % augmente, plus le bruit devient visible
jusqu'à totalement recouvrir l'image à 100 % (surtout en mode non-Additive, cf. plus bas) — à
utiliser avec parcimonie sur un rendu propre, ou à fond pour un effet volontairement dégradé/
rétro.

**Images** : `adjustments/adjustments-noise/01-adjustments-noise.jpg`, `[icône geste 1-finger]`

#### Noise Style Buttons

**Technique** : **3 styles** :
- **Clouds** : bruit le plus **grossier**, aspect « nuageux » à grande échelle.
- **Billows** : similaire à Clouds mais avec un effet « billowing » — plus **fin et texturé**.
- **Ridges** : le plus **détaillé**, à grande échelle rappelle des reflets de lumière sur
  l'eau (bords plus « durs »).

**Usage** : Clouds pour un grain doux et large (texture de fond, ciel nuageux stylisé) ;
Billows pour un grain plus texturé conservant un aspect organique fin (peau, tissu) ; Ridges
pour un motif très détaillé et dur, utile en texture décorative (reflets sur l'eau, effet
métallique gravé).

**Effet des réglages** : Chaque style change la STRUCTURE du bruit généré (algorithme
différent), pas seulement son intensité — essayer les 3 sur le même % donne 3 textures
visuellement très différentes.

#### Sliders (Scale / Octaves / Turbulence)

**Technique** :
- **Scale** : ajuste la **taille** du grain.
- **Octaves** : ajuste la **complexité** et ajoute du détail au bruit (couches superposées).
- **Turbulence** : **tord et déforme** le motif de bruit, ajoutant complexité et détail
  supplémentaires.

**Usage** : Augmenter Scale pour un grain plus grossier/visible de loin (texture
d'arrière-plan) ; Octaves pour enrichir le détail sans changer la taille de base (texture
plus « riche » à toutes les échelles) ; Turbulence pour casser la régularité et donner un
aspect plus naturel/chaotique (éviter un motif de bruit trop répétitif et artificiel).

**Effet des réglages** : Scale = taille des « grains » individuels. Octaves = nombre de
couches de détail superposées (plus de complexité visuelle sans changer l'échelle globale).
Turbulence = déformation/torsion du motif — à 0, motif régulier ; monté, motif de plus en
plus organique et irrégulier.

#### Channel Buttons

**Technique** : **3 boutons** pour la couleur du bruit et le mode Additive :
- **Single** : bruit **monochrome** noir & blanc.
- **Multi** : bruit **multicolore**.
- **Additive** : toggle on/off. **Activé** = le bruit devient **transparent**, laisse
  transparaître l'image même à **100 %**. **Désactivé** = bruit **opaque**, masque
  complètement l'image à 100 %.

**Usage** : Single pour un grain façon pellicule N&B (photo argentique) ; Multi pour un grain
coloré façon défaut de capteur numérique ou effet psychédélique. Additive ON quand on veut
que le bruit reste toujours visible en transparence par-dessus l'image (texture qui
s'ajoute) ; Additive OFF si on veut pouvoir aller jusqu'à recouvrir complètement l'image de
bruit à 100 % (effet de « parasite total »).

**Effet des réglages** : Additive change fondamentalement le comportement du % principal —
avec Additive ON, monter à 100 % ne masque JAMAIS complètement l'image en dessous (le bruit
reste semi-transparent) ; avec Additive OFF, 100 % masque totalement l'image.

**Images** : `adjustments/adjustments-noise/03-adjustments-noise.jpg`

---

### Sharpen — .../adjustments/adjustments-sharpen

#### Touch Controls

**Technique** : Accès *Adjustments → Sharpen*. Crée des **transitions dures** clair/sombre
pour un rendu plus net/focus. Glisser **droite/gauche**. Barre bleue « Slide to adjust »,
**défaut = 0 %**, **plage implicite jusqu'à 100 %** (cohérent avec les autres filtres de la
section, non chiffrée explicitement sur cette page précise mais la borne haute n'est pas
donnée non plus — traitement identique aux autres barres « Slide to adjust »).

**Usage** : Utilisé en toute fin de dessin/retouche pour redonner du « punch » à une image
qui semble légèrement molle (souvent après un export/redimensionnement, ou après un Blur
appliqué ailleurs sur l'image) — à appliquer avec modération, un excès crée un aspect
« cramé »/artificiel avec des halos autour des contours.

**Effet des réglages** : 0 % = aucun changement. Plus le % monte, plus les transitions clair/
sombre aux bords des formes sont accentuées (contraste local renforcé) — au-delà d'un certain
seuil, apparition de halos/artefacts visibles autour des contours (signe qu'on est allé trop
loin).

**Images** : `adjustments/adjustments-sharpen/01-adjustments-sharpen.jpg`, `[icône geste 1-finger]`,
`adjustments/adjustments-sharpen/03-adjustments-sharpen.jpg`

---

### Bloom — .../adjustments/bloom

#### Touch Controls (intensité principale)

**Technique** : Accès *Adjustments → Bloom*. Glisser **droite/gauche**. Barre titrée
**« Bloom »**, **défaut = 0 %**. **Bas %** = seules les zones les plus **claires** émettent une
lueur. Plus le slider monte, plus le Bloom **s'étend vers les tons sombres**.

**Usage** : Typique pour une ambiance lumineuse/magique (rayons de soleil, néons, magie/
fantasy) — appliquer en Pencil Filter pour ne faire briller qu'une source de lumière précise
(une lampe, une épée magique) plutôt que toute l'image.

**Effet des réglages** : % bas = seules les zones DÉJÀ très claires de l'image (sources de
lumière, reflets) reçoivent une lueur — effet subtil et réaliste. % élevé = la lueur
« contamine » aussi les tons moyens/sombres environnants — effet plus onirique/exagéré, à
réserver à un rendu stylisé plutôt que réaliste.

**Images** : `adjustments/bloom/01-bloom.jpg`, `[icône geste 1-finger]`

#### Transition

**Technique** : Contrôle **quels tons** reçoivent le Bloom. **0 %** = Bloom appliqué à
**tous** les tons. Vers la **droite** = réduit progressivement le Bloom sur les tons **sombres
et moyens** (effet plus sélectif, réservé aux tons clairs).

**Usage** : Resserrer l'effet aux seules zones les plus lumineuses quand le Bloom principal
est trop généralisé et « délave » toute l'image — typique pour garder un contraste net
ailleurs tout en gardant un effet ciblé sur la source de lumière.

**Effet des réglages** : 0 % = Bloom appliqué à tous les tons également. Augmenter réduit
progressivement l'effet sur les tons sombres/moyens — permet de cibler l'effet SEULEMENT sur
les zones déjà claires, pour un résultat plus propre/contrôlé.

#### Size

**Technique** : Ajuste la **taille et le flou des bords** du Bloom (étalement/douceur de la
lueur).

**Usage** : Augmenter pour un halo large et doux (ambiance brumeuse, rêveuse) ; garder petit
pour un point lumineux net et concentré (reflet ponctuel, étincelle).

**Effet des réglages** : Contrôle l'étalement spatial ET la douceur des bords de la lueur —
plus grand = plus diffus et étendu.

#### Burn

**Technique** : Ajuste l'**intensité** globale du Bloom.

**Usage** : Augmenter pour un effet de surexposition volontaire (lumière « qui brûle »
l'image, façon flare de caméra) ; garder bas pour un effet lumineux discret.

**Effet des réglages** : Contrôle l'intensité pure du halo, indépendamment de sa taille
(Size) ou de sa sélectivité tonale (Transition) — les 3 réglages se combinent pour un
contrôle complet de l'aspect du Bloom.

**Images** : `adjustments/bloom/03-bloom.jpg`, `[icône geste left-point]`

---

### Glitch — .../adjustments/adjustments-glitch

> Accès commun : *Adjustments → Glitch* → tap **Layer** ou **Pencil** pour entrer dans
> l'interface. **4 effets**, chacun avec son propre bouton de sélection + slider global % +
> contrôles spécifiques + **Zoom** commun à tous.

#### Artifact

**Technique** : Réplique visuellement la corruption de vidéos/images numériques. Léger =
bruit horizontal discret ; extrême = effet « tempête de neige » de blocs. Barre **« Glitch »**,
défaut **0 %**. Avec tous les contrôles à zéro et Glitch à **100 %**, produit de petites lignes
horizontales éparses.

**Sous-contrôles** :
- **Amount** : quantité de **blocs décalés** ajoutés, plage **None → Max**.
- **Block Size** : taille des blocs appliqués à l'effet.
- **Zoom** : taille des blocs **et** des lignes horizontales appliqués à l'effet.

**Usage** : Pour un effet « corruption de fichier numérique » léger (esthétique
« vaporwave »/glitch-art) ou extrême (effet chaotique façon écran cassé) — typique en
habillage graphique ou pour illustrer un thème « cyber/dystopie ».

**Effet des réglages** : Amount = quantité de blocs décalés ajoutés (None = juste les lignes
de base, Max = chaos de blocs). Block Size = taille de ces blocs (petit = grain fin façon
bruit numérique, grand = blocs rectangulaires bien visibles). Zoom = échelle globale des
lignes/blocs (change la « résolution » apparente de l'effet).

**Images** : `adjustments/adjustments-glitch/01-adjustments-glitch.jpg`, `[icône geste 1-finger]`,
`adjustments/adjustments-glitch/03-adjustments-glitch.jpg`

#### Wave

**Technique** : Réplique un signal vidéo analogique mal réglé — vagues distordues. Léger =
léger décalage horizontal ; extrême = lignes de balayage (scan lines) façon trame. Barre
« Glitch », défaut 0 %. **Particularité** : si **Amplitude ou Frequency est à None**, Wave
**ne produit aucun effet même à 100 % Glitch** — il faut une valeur non-nulle sur les 3
réglages (%, Amplitude, Frequency) simultanément pour activer l'effet.

**Sous-contrôles** :
- **Amplitude** : quantité de décalage **horizontal** de la vague.
- **Frequency** : quantité de décalage **vertical** de la vague.
- **Zoom** : taille des bandes horizontales.

**Usage** : Pour un effet « vieille télé/signal analogique mal réglé » — nécessite de régler
Amplitude ET Frequency en même temps (aucun effet si l'un des deux est à None), point de
vigilance à retenir pour ne pas croire l'outil cassé.

**Effet des réglages** : Amplitude = force du décalage horizontal (ondulation plus ou moins
large). Frequency = force du décalage vertical (densité des vagues). Zoom = taille des
bandes horizontales visibles à fort réglage (scan lines).

**Images** : `adjustments/adjustments-glitch/04-adjustments-glitch.jpg`

#### Signal

**Technique** : Réplique une interférence de signal vidéo analogique — lignes de trame.
Léger = léger bruit + offset d'image ; extrême = scan lines + blocs mono/colorés. À noter :
tous contrôles à zéro et Glitch à 100 % → **aucun effet** (contrairement à Artifact qui, lui,
produit un effet minimal dans les mêmes conditions).

**Sous-contrôles** :
- **Amount** : lignes horizontales appliquées, plage **None → Max**.
- **Block size** : taille des blocs.
- **Zoom** : taille des blocs et lignes horizontales.

**Usage** : Pour un effet « interférence de signal TV/antenne » — comme Wave, nécessite une
combinaison de % + Amount pour produire un effet visible.

**Effet des réglages** : Amount = quantité de lignes horizontales (None→Max). Block size =
taille des blocs mono/colorés qui apparaissent à fort réglage. Zoom = échelle globale de
l'effet.

**Images** : `[icône geste left-point]`, `adjustments/adjustments-glitch/06-adjustments-glitch.jpg`

#### Diverge

**Technique** : Réplique un glitch vidéo numérique combiné à de l'aberration chromatique.
Léger = léger effet chromatique + petites scan lines ; extrême = séparation chromatique
dramatique + gros blocs/scan lines. Tous contrôles à zéro + Glitch 100 % → aucun effet.

**Sous-contrôles** :
- **Red Shift** : décalage **diagonal** du plan rouge (RGB) ; positif = décale **vers le bas
  et la droite** ; négatif = **vers le haut et la gauche**.
- **Green Shift** : décalage **diagonal** du plan vert ; positif = **haut-droite** ; négatif =
  **bas-gauche**. Contrôle **également** le décalage des blocs/lignes horizontales dans
  l'image.
- **Blue Shift** : décalage **vertical** du plan bleu ; positif = **vers le bas** ; négatif =
  **vers le haut**.
- **Zoom** : taille des blocs et lignes horizontales.

**Usage** : Pour un effet combinant glitch numérique ET aberration chromatique — typique pour
une esthétique « erreur d'affichage » psychédélique ou une transition d'écran stylisée.

**Effet des réglages** : Red/Green/Blue Shift décalent chaque plan couleur dans une direction
propre (diagonale pour Red/Green, verticale pour Blue) — jouer sur les 3 indépendamment
permet de contrôler précisément la direction et l'intensité de la séparation chromatique
perçue. Green Shift a un rôle double (décalage du plan ET des blocs/lignes), à garder en tête
si le résultat des blocs semble incohérent avec les autres sliders.

**Images** : `adjustments/adjustments-glitch/07-adjustments-glitch.jpg`,
`adjustments/adjustments-glitch/08-adjustments-glitch.jpg`

---

### Halftone — .../adjustments/halftone

> **Heads Up** : Halftone est un effet **numérique** — pour une vraie sérigraphie, laisser
> l'imprimeur produire physiquement l'effet plutôt que de l'appliquer dans Procreate.

#### Touch Controls (taille de trame)

**Technique** : Accès *Adjustments → Halftone*. Barre en haut **« Adjust Halftone »**, affiche
la **taille de trame** (screen size = taille + positionnement des points) en %. **Défaut =
0 %** (aucune trame). Glisser droite = agrandit la trame ; gauche = réduit.

**Usage** : Pour un rendu « impression BD/comics rétro » ou « sérigraphie » — augmenter la
taille de trame pour un effet plus graphique/grossier (points bien visibles), la réduire pour
un rendu plus subtil proche de l'image d'origine.

**Effet des réglages** : 0 % = aucune trame (image intacte). Plus le % augmente, plus les
points de la trame grossissent — au point de rendre l'image méconnaissable à très haut %, ne
laissant plus qu'un motif de points.

**Images** : `adjustments/halftone/01-halftone.jpg`, `[icône geste 1-finger]`

#### Interface (3 styles)

**Technique** :
- **Full Color** : trame **couleur**, fond conservant les couleurs d'origine — effet façon
  impression magazine.
- **Screen Print** : trame **couleur**, **blanc traversant l'arrière-plan** — effet façon
  sérigraphie.
- **Newspaper** : trame en **niveaux de gris** — effet façon impression journal.

**Usage** : Full Color pour un rendu magazine imprimé couleur classique ; Screen Print pour
simuler une sérigraphie (fond blanc qui transparaît, typique t-shirt/poster) ; Newspaper pour
un rendu N&B façon presse écrite.

**Effet des réglages** : Chaque style change la STRUCTURE de la trame (couleur vs niveaux de
gris, fond transparent ou non) — pas seulement son intensité, qui reste réglée par le slider
principal.

**Images** : `adjustments/halftone/03-halftone.jpg`

---

### Chromatic Aberration — .../adjustments/chromatic-aberration

> Réplique un halo bleu/rouge subtil de type objectif photo. **2 modes** : **Perspective**
> (point focal radial) et **Displace** (glissé directionnel uniforme).

#### Perspective Mode — Touch Controls

**Technique** : Barre **« Chromatic Aberration »**, défaut **0 %**. Droite = augmente la
séparation rouge/bleu ; gauche = diminue.

**Usage** : Positionner le point focal SUR le sujet principal (souvent pas le centre
géométrique de l'image) pour un effet crédible façon « objectif photo » — typique en fin de
composition pour un rendu plus « cinéma/photo » qu'un rendu numérique plat.

**Effet des réglages** : Le % contrôle l'intensité globale de la séparation rouge/bleu.

**Images** : `adjustments/chromatic-aberration/01-chromatic-aberration.jpg`,
`adjustments/chromatic-aberration/02-chromatic-aberration.jpg`

#### Perspective Mode — Focal Point

**Technique** : Un petit **cercle ombré** apparaît au **centre du canvas** à l'activation =
*Focal Point*. L'effet **rayonne depuis son centre**, s'exagérant à mesure qu'on s'en
éloigne. **Touch and drag le point blanc central** pour le repositionner — **plaçable même
hors du canvas** (réduire le zoom du canvas pour accéder à cette zone, puis y glisser le
point).

**Usage** : cf. paragraphe ci-dessus — déplacer le point focal sur le sujet réel de la
composition avant de régler le %.

**Effet des réglages** : Plus on s'éloigne du point focal, plus l'effet est fort — donc la
position du point détermine où l'image reste « propre » (près du point) et où elle devient
chromatiquement décalée (loin du point).

**Images** : `adjustments/chromatic-aberration/03-chromatic-aberration.jpg`

#### Perspective Mode — Transition

**Technique** : Contrôle le **flou du bord** de l'effet qui rayonne depuis le point focal.
**0 %** = bord **doux/subtil**. **100 %** = bord **plus dur, plus défini**.

**Usage** : Baisser pour un effet doux et progressif (réaliste) ; monter pour un bord dur et
défini (plus graphique/stylisé).

**Effet des réglages** : Dureté du dégradé de l'effet au fil de la distance au point focal.

#### Perspective Mode — Fall off

**Technique** : Distance **radiale** depuis le point focal avant que l'effet ne s'applique.
**0 %** = effet appliqué **directement depuis le bord** du point focal. **100 %** = zone
**claire de délai** entre le point focal et le bord du canvas, avant que l'effet ne commence.

**Usage** : Monter Fall off si on veut préserver une zone centrale totalement nette avant que
l'effet ne commence à s'appliquer (ex. garder un visage net et n'appliquer l'aberration qu'en
périphérie).

**Effet des réglages** : Distance « morte » avant que l'effet ne commence du tout — se
combine avec Transition pour sculpter précisément où et comment l'effet apparaît en
s'éloignant du point focal.

#### Displace Mode — Touch Controls

**Technique** : Pas de point focal — l'effet se dirige par un **glissé** définissant à la fois
**distance et direction** de la séparation rouge/bleu.

**Usage** : Pour un effet uniforme sur toute l'image (pas de point central) — typique pour un
habillage graphique général plutôt qu'un effet localisé sur un sujet.

**Effet des réglages** : Le glissé définit distance ET direction de la séparation rouge/bleu
en un seul geste.

**Images** : `[icône geste 1-finger]`, `adjustments/chromatic-aberration/05-chromatic-aberration.jpg`

#### Displace Mode — Blur

**Technique** : Slider, **défaut 0 %** (zéro flou). Vers la droite = augmente **douceur et
flou** de l'effet.

**Usage** : Adoucir les bords de la séparation (plus réaliste/subtil à valeur basse, plus
« sale »/graphique à valeur haute).

**Effet des réglages** : Douceur du bord de la séparation rouge/bleu, indépendante de sa
distance/direction (réglée par le glissé ci-dessus).

#### Displace Mode — Transparency

**Technique** : Slider, **défaut 0 %** (zéro transparence). Vers la droite = **diminue** la
transparence de l'effet (contre-intuitif : augmenter la valeur rend l'effet **plus opaque**,
pas plus transparent — vérifié verbatim : « Moving the slider to the right will decrease the
Transparency »).

**Usage** : Point de vigilance à connaître pour ne pas être surpris par le sens du slider.

**Effet des réglages** : Contrairement à l'intuition, augmenter la valeur RÉDUIT la
transparence de l'effet (le rend plus visible/opaque) — signalé tel quel dans le manuel
lui-même.

---

### Liquify — .../adjustments/adjustments-liquify

> **Heads Up** : Liquify ne fonctionne pas en 3D Painting. Contrairement à un simple glissé,
> Liquify fonctionne **comme une brosse** — on « peint » l'effet au doigt ou au Pencil.

#### Modes (7 au total, dont Reconstruct)

**Technique** : Bouton le plus à gauche de la barre du bas, **défaut = Push** ; tap → liste des
modes :
- **Push** : comme un smudge puissant, déplace les pixels **dans le sens du trait**.
- **Twirl** : réglage gauche/droite, **tord** les pixels autour du trait. **Apple Pencil Pro** :
  utilisable via le **barrel roll** — sélectionner Twirl Left ou Twirl Right puis **faire
  tourner le stylet** pour contrôler la quantité de liquéfaction.
- **Pinch** : **aspire** les pixels environnants vers le trait.
- **Expand** : **repousse** les pixels environnants, effet « ballon ».
- **Crystals** : repousse les pixels **de façon irrégulière**, créant des éclats nets et
  tranchants.
- **Edge** : aspire les pixels environnants vers une **ligne** (plutôt qu'un point unique),
  donnant l'apparence de **replier deux moitiés** de l'image l'une sur l'autre.
- **Reconstruct** : mode à part — peindre avec cet effet **restaure l'œuvre d'origine** sous
  les effets Liquify appliqués. Utile pour corriger une zone sur-liquéfiée sans perdre le
  reste des effets.

**Usage** : Push pour déplacer une masse de matière dans une direction (repositionner un pli
de vêtement, une mèche de cheveux) ; Twirl pour un effet tourbillon (fumée, eau, effet
capillaire stylisé) ; Pinch pour resserrer/affiner une forme (amincir une silhouette,
resserrer une pupille) ; Expand pour gonfler/arrondir (effet « ballon », exagération
cartoon) ; Crystals pour un effet de fracture/éclat (verre brisé, cristal) ; Edge pour
replier une forme sur elle-même le long d'une ligne (effet de pli/fusion) ; Reconstruct pour
EFFACER localement un excès de liquéfaction ailleurs appliqué, sans tout annuler.

**Effet des réglages** : Chaque mode déplace les pixels selon une logique géométrique
différente (translation directionnelle pour Push, rotation pour Twirl, convergence pour
Pinch, divergence pour Expand, divergence irrégulière pour Crystals, convergence linéaire
pour Edge) — le choix du mode est LE réglage le plus déterminant du résultat, bien plus que
les sliders de Dynamics ci-dessous.

**Images** : `adjustments/adjustments-liquify/01-adjustments-liquify.jpg`, `[icône geste 1-finger]`

#### Touch Controls (pression)

**Technique** : Slider **Pressure** contrôle l'effet **maximal** applicable à pleine pression
Apple Pencil. **Au doigt**, l'effet appliqué est **toujours au maximum** réglé sur ce slider —
sans la variance de pression du Pencil.

**Usage** : Au doigt, l'artiste n'a accès qu'à UNE seule intensité (le max réglé sur
Pressure) — pour un contrôle fin et progressif, utiliser l'Apple Pencil qui module l'effet
selon la force d'appui réelle (dégradés d'intensité impossibles au doigt).

**Effet des réglages** : Le slider Pressure plafonne l'intensité MAXIMALE atteignable au
Pencil à pleine pression — au doigt, cette valeur max est TOUJOURS appliquée intégralement.

#### Dynamics — Size / Pressure / Distortion / Momentum

**Technique** :
- **Size** : taille de la « brosse » Liquify — détermine la zone affectée.
- **Pressure** : force de l'effet selon la pression du Pencil.
- **Distortion** : introduit des **éléments chaotiques** — rend l'effet plus tordu/dentelé/
  torturé.
- **Momentum** : l'effet **continue après avoir levé** le doigt/stylet — comme si l'effet
  avait « dépassé » (overshot) le trait.

**Usage** : Réduire Size pour un travail de détail précis (retouche d'un œil, d'un doigt) ;
l'augmenter pour une déformation large et rapide (silhouette entière). Augmenter Distortion
pour un résultat plus chaotique/organique (fumée, flammes) ; le garder bas pour un résultat
propre et prévisible (redimensionner une forme géométrique sans la rendre « sale »).
Augmenter Momentum pour un effet qui continue de « couler » après le geste (liquide, fumée
qui continue de se déplacer) ; le mettre à 0 pour un contrôle totalement figé dès qu'on lève
le doigt.

**Effet des réglages** : Size = zone d'influence du pinceau Liquify. Pressure = plafond
d'intensité (cf. ci-dessus). Distortion = ajoute du bruit/chaos aléatoire à la déformation de
base. Momentum = fait persister l'effet après la fin du geste physique (simule une inertie/
viscosité).

**Images** : `adjustments/adjustments-liquify/03-adjustments-liquify.jpg`,
`adjustments/adjustments-liquify/04-adjustments-liquify.jpg`

#### Adjust and Reset

**Technique** : Une fois des changements faits, les boutons **Adjust** et **Reset**
deviennent disponibles.
- **Adjust** : révèle le slider **Amount** — glisser vers la gauche **réduit la force** de
  l'effet déjà appliqué (a posteriori, non destructif tant qu'on n'a pas commité).
- **Reset** : annule les changements, **reste** dans l'interface Liquify.

**Usage** : Utiliser Adjust après coup si l'effet global est trop fort mais qu'on ne veut pas
tout recommencer (réduire uniformément l'intensité déjà appliquée) ; utiliser Reset pour
recommencer entièrement une zone ratée.

**Effet des réglages** : Le slider Amount d'Adjust réduit PROPORTIONNELLEMENT tous les effets
Liquify déjà peints dans cette session (pas un geste ciblé comme Reconstruct, mais un global
uniforme).

---

### Clone — .../adjustments/adjustments-clone

> **Heads Up** : Clone ne fonctionne pas en 3D Painting.

#### Touch Controls

**Technique** : Accès *Adjustments → Clone*. Un **disque** apparaît au centre de l'écran —
**glisser le disque** vers la zone source à cloner, puis **peindre ailleurs** sur le canvas
(doigt ou Apple Pencil) : le contenu sous le disque se clone à l'endroit peint. **N'importe
quelle brosse Procreate** sert de brosse de clonage.

**Verrouillage de la source** : le disque se **déplace automatiquement** pendant le clonage
(suit la position relative du pinceau). **Press-and-hold** le disque un instant pour le
**verrouiller** — le disque **pulse** visuellement et **« Clone lock »** apparaît en
notification système. **Press-and-hold à nouveau** pour déverrouiller.

**Usage** : Typique pour dupliquer un élément répétitif (une tuile de toit, une feuille dans
un feuillage, une étoile dans un ciel) sans le redessiner à chaque fois, ou pour effacer un
élément indésirable en le recouvrant du contenu voisin (façon retouche photo de suppression
d'objet). Verrouiller la source (press-and-hold) dès qu'on doit peindre une zone de
destination plus grande que le déplacement naturel du disque ne le permettrait sans verrou
(sinon la source dérive avec le pinceau et finit par cloner depuis un endroit non voulu).

**Effet des réglages** : Le choix de la BROSSE de clonage change la texture du résultat (une
brosse texturée donne un clonage moins « collé » qu'une brosse dure ronde) — à choisir selon
si l'on veut un clonage discret (brosse douce, faible opacité) ou franc (brosse dure, pleine
opacité).

**Images** : `adjustments/adjustments-clone/01-adjustments-clone.jpg`, `[icône geste 1-finger]`,
`adjustments/adjustments-clone/03-adjustments-clone.jpg`

#### Interface (sliders latéraux)

**Technique** : **Slider du haut** (sidebar) = taille de la zone **peinte** (destination) avec
l'outil Clone. **Slider du bas** = **force/intensité** de la fonction de clonage.

**Usage** : Augmenter le slider du haut pour cloner une grande zone en un seul passage
(rapide mais moins précis) ; le réduire pour un travail de détail précis en bordure d'un
élément à dupliquer. Réduire le slider du bas pour un clonage subtil qui se mélange avec
l'existant (effet de texture) ; l'augmenter pour un clonage franc qui remplace complètement.

**Effet des réglages** : Slider du haut = taille de la zone peinte à CHAQUE passage de
pinceau. Slider du bas = force/opacité du clonage à chaque passage — un réglage bas
nécessite plusieurs passages superposés pour un résultat opaque complet (façon aérographe),
un réglage haut clone en un seul passage.

**Images** : `[icône geste left-point]`, `[icône geste pencil]`,
`adjustments/adjustments-clone/06-adjustments-clone.jpg`

---

## 3D Painting — HORS PÉRIMÈTRE (décision du propriétaire) — https://help.procreate.com/procreate/handbook/3d-painting

> **Décision de périmètre** : la peinture 3D est explicitement **exclue** du périmètre
> d'Encre Infinie (moteur 2D vectoriel à chunks). Cette section est relevée de façon
> **condensée**, uniquement pour repérer ce qui serait transposable en 2D — pas de détail de
> réglages ligne à ligne (pas de rubriques Usage/Effet des réglages par item), et aucune
> implémentation n'est prévue pour le reste (UV maps, meshes, Texture Sets, AR, export 3D).
> 23 images de référence ont tout de même été téléchargées dans
> `docs/procreate-handbook/photos/3d-painting/` (cf. `referentiel/images-4.csv`) au cas où un
> besoin de consultation ultérieure apparaîtrait.

### Vue d'ensemble condensée par page

- **Import** (.../3d-painting/import) : import de modèles .USDZ/.OBJ (UV map obligatoire),
  3 voies d'import (Files, drag-and-drop, AirDrop), pack de modèles fourni par Procreate.
  *Rien de transposable en 2D.*
- **Basics** (.../3d-painting/basics) : concept d'UV map (dépliage 2D de la surface 3D) ;
  peinture ensuite identique à un canvas 2D classique une fois le mesh sélectionné (flash
  bleu au tap). *Rien de transposable en 2D.*
- **Interface & Gestures** (.../3d-painting/interface-gestures) : gestes dédiés (2 doigts =
  déplacer l'objet, 1 doigt = pivoter, pinch = zoom, tap = sélection de mesh façon clipping
  mask). Contient le **Reference companion** — panneau flottant déplaçable/redimensionnable
  à 3 vues (2D/3D/Image), potentiellement **transposable en 2D** comme fenêtre de référence
  d'image externe flottante (pattern UI générique, zéro dépendance 3D).
- **Layers** (.../3d-painting/layers) : chaque calque contient 3 **Materials** (Color,
  Roughness, Metallics) avec Layer Options réduites propres à chacun (Select/Copy/Fill/Clear/
  Invert). *Idée transposable, à évaluer seulement si un besoin de sous-canaux par calque
  apparaissait un jour (ex. un canal alpha dédié) — non prioritaire, aucune demande actuelle.*
- **Transform** (.../3d-painting/transform) : modes Automatic/Advanced propres à la 3D
  (halo, puck de déplacement/détachement, anneau de scale/rotate 3D, Projection
  Bidirectional/Depth). *Rien de transposable — logique intrinsèquement 3D (mesh, surface,
  profondeur).*
- **Lighting Studio** (.../3d-painting/lighting-studio) : jusqu'à 4 lumières (Hue/Saturation/
  Intensity), 10 environnements préréglés (le texte en annonce 11, incohérence du manuel
  lui-même), Exposure 0-500 %. *Idée transposable si un mode « rendu/aperçu stylé » était
  envisagé un jour côté 2D — mais rien à coder aujourd'hui, aucun équivalent 2D actuel n'a de
  notion d'éclairage.*
- **Share** (.../3d-painting/share) : export modèle (Procreate/USDZ/OBJ), image/vidéo
  (JPEG/PNG/TIFF, GIF/PNG/MP4/HEVC animés avec rotate/swing/duration/zoom/ease), textures à
  plat (Share Textures, 5 canaux PNG). *Rien de transposable — spécifique à l'export d'un
  objet 3D animable.*

### Conclusion 3D

Sur les 3 idées repérées (Reference companion flottant, Materials par calque, Lighting
Studio), **aucune n'est actionnable immédiatement** : ce sont des inspirations à garder en
tête pour des chantiers futurs et non-3D (fenêtre de référence d'image, sous-canaux de
calque, mode de rendu stylé), pas des éléments à développer maintenant. Aucun autre élément
de cette section n'est pertinent pour Encre Infinie.

---

## Synthèse — pistes pour Encre Infinie

### Selections & Transform : le plus directement transposable

Le système de sélection Procreate (4 modes combinables + Add/Remove/Invert + Feather +
Save/Load + Select Layer Contents) et son système de Transform (Freeform/Uniform/Distort/
Warp + Snapping/Magnetics + Interpolation) sont **conçus pour un moteur vectoriel aussi bien
que raster** — la plupart des opérations (booléens de chemins, matrices affines, guides
d'alignement) se transposent **sans perte** sur des rubans vectoriels comme les nôtres. Points
notables à retenir en priorité :
- Le **double retour visuel** pointillés (en cours) → hachures diagonales (validé) est un
  vocabulaire d'état simple et lisible, à reproduire (`stroke-dasharray` animé).
- **Reload Previous Selection** (tap-and-hold) et **Select Layer Contents** (tap-hold 2
  doigts) sont deux raccourcis à très faible coût d'implémentation et fort gain UX.
- **Snapping/Magnetics** (lignes bleues/jaunes, sliders Distance 1→50px et Velocity
  None→Max, verrou d'axe à 15°) forme un système d'alignement complet et cohérent, entièrement
  applicable à notre moteur.
- Le couple **Nœuds colorés** (bleu = redimension, vert = rotation contenu, jaune = rotation
  boîte) est une signalétique à copier telle quelle.

### Adjustments : suppose un pipeline de rastérisation (WebGL)

Tous les filtres/adjustments manipulent des **pixels** ; notre moteur étant vectoriel, cela
implique soit une **rastérisation à la demande** du calque (render-to-texture) suivie d'un
shader, soit un **pipeline de post-traitement GPU non-destructif** (le moteur étant déjà
WebGL, ces effets sont en pratique des **fragment shaders classiques**). Priorités
suggérées, du plus simple/impactant au plus coûteux :
1. **Corrections couleur** (HSB, Color Balance, Curves+histogramme, Gradient Map à 8 presets) :
   shaders couleur triviaux, applicables non-destructivement.
2. **Bloom** et **Chromatic Aberration** : peu coûteux, très visuels, mécaniques déjà décrites
   en détail ci-dessus (Transition/Size/Burn ; Focal Point/Transition/Fall off).
3. **Trio de flous** (Gaussian/Motion/Perspective) et **Sharpen** : shaders standards.
4. **Glitch** (4 sous-types) et **Halftone** (3 styles) : effets procéduraux stylés,
   relativement simples en shader.
5. **Liquify** (7 modes dont Reconstruct) et **Clone** (disque source verrouillable) :
   nécessitent un **displacement/échantillonnage raster au pinceau** — les plus coûteux,
   à planifier en dernier.
- Le pattern d'interaction **« glisser sur le canvas = ajuster la valeur, % affiché en
  direct »** + menu **Adjustment Actions (Preview/Apply/Reset/Undo/Cancel)** est un standard
  UX à reproduire tel quel, indépendamment de l'ordre d'implémentation des effets.
- Le **mode Pencil** (application locale au pinceau, icône sparkle) est un différenciateur
  fort et généralisable à tous les filtres, y compris futurs.

### 3D Painting : hors périmètre (décision du propriétaire)

Voir section dédiée ci-dessus. Rien à implémenter ; seules 3 idées génériques (Reference
companion flottant, Materials par calque, Lighting Studio) sont gardées en mémoire pour
d'éventuels chantiers futurs sans rapport avec la 3D elle-même.

---

## Notes méthodologiques

- **Aucune image de manifest.csv modifiée** : conformément à la consigne, seules de
  nouvelles entrées ont été ajoutées dans `referentiel/images-4.csv` (148 images référencées
  au total sur les 35 pages : 125 déjà présentes dans `manifest.csv` — essentiellement les
  icônes de gestes de la main réutilisées à travers tout le manuel — et **23 nouvelles
  images téléchargées**, toutes pour la section 3D Painting jusque-là absente du dépôt).
- **2 incohérences internes au manuel officiel** relevées et signalées telles quelles (pas
  des erreurs d'extraction, vérifiées dans le HTML brut) :
  1. Défaut d'Interpolation en Transform : « Nearest » (page *Interface and Gestures*) vs
     « Bilinear » (page *Interpolation* dédiée).
  2. Lighting Studio : « 11 different environments » annoncés dans le texte, mais liste de
     **10** éléments effectivement énumérée.
- **Recolor** (Color Adjustments) : mentionné une seule fois dans la phrase d'introduction de
  la page, sans section dédiée développée — absence confirmée dans le HTML source, pas une
  troncature de l'extraction.
- **3D Painting condensé** : suite à la précision de périmètre du propriétaire (via
  team-lead), la section 3D a été réduite d'un relevé exhaustif (Technique/Visuel/Images par
  réglage) à une synthèse par page, marquée HORS PÉRIMÈTRE en tête — voir section dédiée.
