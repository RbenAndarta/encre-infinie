# Référentiel Procreate — 4. Selections, Transform, Adjustments, 3D Painting

> Relevé exhaustif et verbatim (traduit) des sections **Selections**, **Transform**,
> **Adjustments** et **3D Painting** du manuel officiel Procreate
> (help.procreate.com/procreate/handbook/…), en vue d'intégrer ces fonctionnalités dans
> Encre Infinie. Méthode : téléchargement HTML brut (`curl -A "Mozilla/5.0"`) + extraction
> du texte intégral et des images via un parseur `html.parser` maison (le site ne publie ni
> `__NEXT_DATA__` ni JSON Sanity exploitable ; le contenu est déjà présent dans le HTML
> statique, à l'intérieur de `<main id="page-content">`, après le fil d'Ariane). Chaque
> réglage documenté ci-dessous correspond à un `<h2>`/`<h3>` du manuel ; le nom exact anglais
> de l'UI est conservé, avec traduction française.
>
> **35 pages** couvertes : 7 (Selections) + 8 (Transform) + 12 (Adjustments) + 8 (3D Painting).
> Les chemins d'images sont relatifs à `docs/procreate-handbook/photos/`. Les icônes de gestes
> de la main (`assets.procreate.art/handbook/hands/*.png`, réutilisées sur des dizaines de
> pages du manuel) sont signalées `[icône geste]` plutôt que rattachées à un réglage précis.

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

**Images** : `selections/selections-interface/01-selections-interface.jpg`

#### Create (créer une sélection)

**Technique** : Tap sur le bouton *Selection* (icône ruban) dans la barre du haut → ouvre la
*Selection toolbar* en bas d'écran. Aucune valeur numérique ; c'est un simple bouton
d'activation/bascule.

**Visuel** : Une **ligne pointillée en mouvement** (marching ants non validées) délimite en
temps réel la sélection en cours de tracé.

**Images** : `[icône geste]` (tap).

#### Undo and Redo (pendant le tracé)

**Technique** : *Two-finger tap* = Undo de la dernière action ; *three-finger tap* = Redo.
Fonctionne pendant le dessin de la sélection elle-même (avant validation).

**Visuel** : Aucun retour visuel dédié documenté au-delà du résultat de l'action annulée/rétablie.

#### Commit (valider)

**Technique** : Taper **n'importe quel autre outil** commite la sélection courante.

**Visuel** : La ligne pointillée en mouvement est remplacée par un ombrage : **lignes
diagonales semi-transparentes en mouvement** recouvrent la zone *hors* sélection (convention
inverse d'un logiciel comme Photoshop où ce sont les bords sélectionnés qui pointillent — ici
c'est le non-sélectionné qui est hachuré).

#### Edit (éditer la zone sélectionnée)

**Technique** : Une fois une zone sélectionnée, les outils disponibles sont **Paint, Smudge,
Erase, Fill**, et Transform ; tous n'affectent que l'intérieur, le reste restant intact. Taper
l'outil désiré pour démarrer.

**Visuel** : Le bouton *Selection* ET le bouton de l'outil actif restent tous deux
**surlignés/actifs** simultanément (double état visuel : on est « en sélection » ET « dans
tel outil »).

#### Cancel (annuler)

**Technique** : Retaper le bouton *Selection* referme le mode sélection et revient à l'œuvre,
sans valider.

#### Interface (vue d'ensemble des 4 modes + boutons)

**Technique** : Résumé d'ensemble : « Select content with a fluid hand-drawn line. Tap to
make a polygonal selection. Use a rectangle or ellipse to quickly grab the area you need. Or
simply touch, and let the Automatic selection tool do the work for you. »

**Images** : bloc de 10 numéros de légende (`12345678910`) associés à un schéma annoté de
l'interface complète (capture non individualisée par le parseur — 1 image mère).

#### Selection Button

**Technique** : Bouton dans la **barre de menu du haut**, icône **ruban** (ribbon symbol). Tap
→ ouvre la *Selection toolbar*.

**Visuel** : Icône ruban en haut ; ouverture de la barre du bas au tap.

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

#### Remove

**Technique** : Fonction inverse exacte de Add : dessiner (Freehand/Rectangle/Ellipse) une
zone puis taper **Remove** la soustrait de la sélection existante.

#### Invert

**Technique** : Bascule (toggle) qui inverse intérieur/extérieur de la sélection courante ;
retaper inverse à nouveau (retour à l'état d'origine).

#### Copy & Paste

**Technique** : Un tap duplique le contenu sélectionné sur un **nouveau calque** nommé
littéralement **« From selection »**.

**Visuel** : Icône unique ; pas de sous-menu.

#### Feather

**Technique** : Slider de **0 % à un pourcentage plus élevé**, valeur par défaut **0 %** (bord
net/*crisp*). Plus la valeur augmente, plus les bords de la sélection sont adoucis/diffus.
**Prévisualisation en temps réel** pendant le glissé du slider (le masque de sélection change
visuellement en direct).

**Visuel** : Slider apparaissant au tap sur le bouton *Feather*.

#### Save & Load

**Technique** : Tap **Save & Load** → popup *Selections* → bouton **+** (coin supérieur droit)
pour enregistrer la sélection courante ; tap sur une entrée de la liste pour la recharger.
Approfondi dans la page *Advanced*.

**Visuel** : Popup avec liste + vignettes (miniatures de la forme sélectionnée).

#### Color Fill

**Technique** : Toggle — tap **Color Fill** fait passer l'icône du pot de peinture au **bleu**
(état actif). Toute nouvelle sélection créée pendant que l'état est actif se remplit
automatiquement de la couleur courante. En mode *Freehand*, taper le **nœud circulaire** de
fermeture ferme ET remplit en un geste. Un second tap sur Color Fill désactive la fonction.

**Astuce du manuel** : changer la couleur courante *avant* de sortir de Color Fill change
rétroactivement la couleur de toute sélection déjà remplie pendant que le mode était actif —
« a simple way to experiment with color choice ».

**Visuel** : Icône *Paint Bucket*, viré au bleu quand actif.

#### Clear

**Technique** : Supprime la sélection active. Un **two-finger tap** juste après annule ce
Clear (undo dédié, distinct de l'undo générique).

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

**Images** : `selections/selections-automatic/01-selections-automatic.jpg`

#### Adjust (Selection Threshold)

**Technique** : Tap pour sélectionner une zone, puis **Tap-and-Hold** invoque le réglage
**Selection Threshold**. **Glisser le doigt gauche/droite** ajuste le seuil : gauche = réduit
la zone, droite = augmente (la sélection « déborde » alors vers les zones de couleur proche
avoisinantes). **Fonctionne exactement comme le seuil de *ColorDrop*** (référence croisée
explicite du manuel — comportement identique documenté ailleurs dans Colors).

**Visuel** : La sélection s'affiche en **couleurs inversées** — ex. une grande zone bleue
sélectionnée apparaît **jaune**.

**Images** : `[icône geste left-point]`, `selections/selections-automatic/03-selections-automatic.jpg`

#### Add

**Technique** : Continuer à taper d'autres zones les ajoute automatiquement (pas de bouton
dédié, cf. ci-dessus). Alternative : basculer vers un autre mode de sélection (Freehand,
Rectangle, Ellipse) pour ajouter des formes de nature différente à la même sélection globale.

#### Commit and Edit

**Technique** : Taper un autre outil applique la sélection. Le retour visuel de validation
(hachures diagonales semi-transparentes mobiles hors de la zone) est identique à celui du
mode générique. Outils ensuite disponibles : **Paint, Smudge, Erase, ColorDrop**, Transform.

**Images** : `[icône geste 1-finger]`, `selections/selections-automatic/05-selections-automatic.jpg`,
`selections/selections-automatic/06-selections-automatic.jpg`,
`selections/selections-automatic/07-selections-automatic.jpg`

#### Cancel

**Technique** : Retaper *Selection button* annule et revient à l'œuvre.

---

### Freehand — .../selections/selections-freehand

#### Create

**Technique** : Selection button → Selection toolbar → tap **Freehand**.

#### Freehand (tracé main levée)

**Technique** : Dessiner n'importe quelle forme au doigt ou au Pencil. **On peut lever et
reposer le doigt/stylet** sans casser le tracé — la ligne continue depuis le dernier point au
lieu de fermer une boucle prématurément. Les gestes de navigation (zoom/pan/rotation)
restent utilisables **pendant** le mode Sélection.

**Images** : `selections/selections-interface/04-selections-interface.jpg`, `[icône geste left-point]`

#### Polygon (nœuds polygonaux)

**Technique** : Chaque **tap** dépose un **nœud d'angle** ; les nœuds successifs sont reliés
par une **ligne droite en pointillés** depuis le nœud précédent — construction de formes
géométriques/anguleuses point par point.

**Astuce du manuel** : combiner Freehand et Polygon dans une même sélection pour des formes
uniques.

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

**Images** : `selections/selections-interface/06-selections-interface.jpg`,
`selections/selections-freehand/06-selections-freehand.jpg`

#### Cancel

**Technique** : Retaper *Selection* pour sortir sans valider.

---

### Rectangle and Ellipse — .../selections/selections-shape

#### Create

**Technique** : Selection button → toolbar → tap **Rectangle** ou **Ellipse** → *touch and
drag* la forme sur le contenu visé. **Formes multiples combinables** : créer plusieurs
ellipses/rectangles (ou un mélange des deux), puis tap **Add** pour les unir en une seule
sélection ; on peut aussi démarrer en Ellipse puis ajouter du Freehand main levée ("mix and
match selection modes freely"). Navigation (zoom/pan/rotation) disponible pendant le tracé.

**Images** : `selections/selections-shape/01-selections-shape.jpg`,
`selections/selections-shape/02-selections-shape.jpg`

#### Commit and Edit

**Technique** : Même duo que les autres modes — **Add/Remove** (reste en mode Sélection) ou
**tap un outil** (valide, hachures diagonales mobiles hors zone). Outils : Paint, Smudge,
Erase, ColorDrop, Transform.

**Images** : `[icône geste 1-finger]`, `selections/selections-shape/04-selections-shape.jpg`

---

### Advanced — .../selections/selections-advanced

#### Reload Previous Selection

**Technique** : **Tap-and-hold** sur le bouton *Selection* recharge la dernière sélection
utilisée. Notification **« Mask Reloaded »** dans la barre système. Réactive automatiquement
le mode Sélection pour d'autres modifications.

**Images** : `selections/selections-advanced/01-selections-advanced.jpg`, `[icône geste hold]`

#### Save and Load Selections — Save

**Technique** : Tap **Save & Load** → tap **+** (coin supérieur droit du popup *Selections*)
→ la sélection est enregistrée sous l'étiquette **« Selection # »** avec **vignette de
prévisualisation** de la forme sélectionnée.

**Images** : `selections/selections-advanced/03-selections-advanced.jpg`

#### Save and Load Selections — Load

**Technique** : Tap **Save & Load** → tap une entrée sauvegardée dans la liste → recharge cette
sélection ; modifications ultérieures possibles.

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

**Images** : `[icône geste 1-finger]`

---

### Settings — .../selections/selections-settings

#### Selection Mask Visibility

**Technique** : Seul réglage de la page. Chemin : **Actions → Prefs**, slider situé « à
mi-hauteur du menu » (« Halfway down the menu »). Contrôle la **force/opacité du motif de
masque** de sélection (les hachures) — rend le masque **plus ou moins translucide**. Aucune
plage numérique précisée dans le texte (pas de %). **Conseil du manuel** : garder une
sélection active pendant l'ajustement pour prévisualiser le changement en temps réel.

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
> Transform sont **différents** de ceux en 2D — voir la page *Transform* de la section 3D.

#### Transform Button

**Technique** : Barre de menu du haut, icône **flèche** (arrow symbol). Tap → sélectionne
automatiquement **tout le contenu du calque courant** et ouvre la Transform toolbar.

**Images** : `transform/transform-interface-gestures/01-transform-interface-gestures.jpg`

#### Bounding Box

**Technique** : Sélection automatique matérialisée par une boîte aux **bords tiretés
mobiles** (moving dashed lines), dimensionnée exactement à la largeur/hauteur du contenu.
Glisser **dedans ou dehors** déplace le contenu ; **pinch dedans** = scale.

**Images** : `transform/transform-interface-gestures/02-transform-interface-gestures.jpg`

#### Transformation Nodes

**Technique** : Petites poignées **bleues**, aux **milieux des côtés** et aux **coins** de la
bounding box. Glisser un **nœud milieu** étire/écrase selon un seul axe ; glisser un **nœud
coin** redimensionne **les deux axes à la fois** (méthode la plus rapide).

**Images** : `[icône geste 1-finger]`

#### Bounding Box Adjust Node

**Technique** : Unique nœud **jaune**, sous la sélection. Le glisser **pivote la bounding box
elle-même** (pas le contenu) autour de son propre milieu, avec ajustement automatique au
mieux de la sélection. Un **lecteur d'angle en temps réel** apparaît pendant le geste. Permet
ensuite de transformer le contenu depuis n'importe quel angle via les nœuds Rotation/
Transformation.

**Images** : `transform/transform-interface-gestures/04-transform-interface-gestures.jpg`

#### Scale Read-out

**Technique** : Lecture automatique (overlay texte) de **largeur × hauteur en pixels**,
affichée pendant qu'on glisse un nœud de Transformation. Purement informatif, pas interactif
en tant que tel (voir *Numeric input* pour la saisie).

#### Snapping (dans Interface and Gestures)

**Technique** : Toggle on/off via le bouton *Snapping*. Quand actif : **lignes bleues**
(alignement avec d'autres calques) et **lignes jaunes** (alignement avec les axes/centre du
canvas). Contient aussi *Magnetics* (verrouillage sur un axe au choix). Renvoi vers la page
dédiée *Snapping*.

**Images** : `[icône geste brush-library]` (illustration générique de comportement)

#### Rotation Node

**Technique** : Unique nœud **vert**, au-dessus de la sélection. Le glisser fait pivoter le
**contenu** (pas la boîte) autour de son propre milieu. **Lecture d'angle en temps réel**
pendant l'ajustement.

#### Transformation Methods (les 4 modes)

**Technique** : Barre du bas, 4 boutons, défaut = **Freeform** à l'activation :
- **Freeform** : étire/écrase sans conserver le ratio d'origine (ex : rendre plus haut sans
  changer la largeur).
- **Uniform** : conserve le ratio d'origine automatiquement.
- **Distort** : crée un effet de perspective ; glisser un nœud coin agrandit/réduit cette
  partie de l'image ; glisser un nœud central cisaille (*shear*/incline) le contenu.
- **Warp** : applique un **maillage (mesh)** à la sélection ; déplacement des nœuds internes
  ou externes pour un effet 3D, jusqu'à **replier une partie de l'image sur elle-même**.

#### Flip

**Technique** : Boutons **Flip Horizontal** / **Flip Vertical** dans la Transform toolbar —
raccourcis instantanés.

#### Rotate

**Technique** : Bouton **Rotate 45°** — rotation en incréments fixes de 45° dans le sens
horaire, à chaque tap.

#### Fit to Screen

**Technique** : Mise à l'échelle instantanée pour remplir le canvas, **2 comportements**
selon l'état de *Magnetics* — les deux préservent le ratio d'aspect (jamais de déformation) :
- **Avec Magnetics** : couverture **maximale** — peut déborder du canvas ; au commit, le
  débordement est **rogné** (cropped).
- **Sans Magnetics** : agrandissement maximal **sans rogner** — peut laisser un espace vide
  horizontal ou vertical sur les bords.

#### Interpolation (résumé, détaillé sur sa propre page)

**Technique** : Icône **ronde**, 2ᵉ en partant de la droite dans la barre Transform. Défaut =
**Nearest** (Nearest Neighbor). Tap → propose **Nearest Neighbor / Bilinear / Bicubic**.
L'**icône graphique reste identique** quel que soit le mode ; seul le **libellé texte**
change pour refléter le mode actif.

**Note qualité** (astuce du manuel) : le libellé change mais le glyphe non.

#### Reset

**Technique** : Bouton **Reset** — annule **tous** les changements faits depuis l'entrée en
Transform, retour à l'état d'origine. Distinct de l'Undo standard :
- **Two-finger tap** = Undo du dernier ajustement seul ; **three-finger tap** = Redo.
- Réglage **« Simplified Undos »** (dans Settings) : activé par défaut → à la sortie de
  Transform, **toutes** les actions de la session Transform sont **compressées en une seule
  étape d'undo**. Désactivé → Procreate mémorise **chaque étape individuellement**, undoable
  une par une même après avoir validé toute la transformation.

#### Numeric input — Freeform and Uniform Transform

**Technique** : Taper un **nœud coin ou côté (bleu)** de la bounding box invoque un **clavier
numérique iOS**.
- **Uniform** : garder l'icône **chaînon (Link)** entre X et Y **connectée** → saisir une
  seule valeur en pixels lie les deux dimensions.
- **Freeform** : taper l'icône **Link** pour la **délier** → saisir largeur et hauteur en
  pixels indépendamment.
- **Contrainte** : valeurs exprimées en **pixels entiers uniquement**, pas de décimales.

#### Numeric input — Rotate an object using numeric input

**Technique** : Taper le **nœud vert (Rotation)** invoque un clavier numérique pour saisir un
**angle exact en degrés**. **Positif = rotation vers la gauche** ; **négatif = rotation vers
la droite** (convention explicite, à l'inverse de l'intuition trigonométrique standard). Les
**décimales sont acceptées** ici (contrairement aux pixels).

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

**Images** : `transform/transform-interface-gestures/01-transform-interface-gestures.jpg`,
`transform/transform-interface-gestures/02-transform-interface-gestures.jpg`,
`[icône geste 1-finger]`, `transform/transform-interface-gestures/04-transform-interface-gestures.jpg`,
`[icône geste brush-library]`, `[icône geste left-point]`

---

### Freeform — .../transform/transform-freeform

#### Move

**Technique** : Glisser un doigt n'importe où (dedans/dehors de la boîte). **Astuce** : taper
hors de la boîte nudge par incréments.

**Images** : `transform/transform-freeform/01-transform-freeform.jpg`, `[icône geste 1-finger]`

#### Snapping (rappel dans Freeform)

**Technique** : Toggle via bouton *Snapping* de la Transform toolbar. Lignes **bleues**
(autres calques) / **jaunes** (quadrants + centre du canvas). Contient *Magnetics* (verrou
d'axe défini par l'utilisateur). Renvoi vers la page *Snapping*.

**Images** : `transform/transform-freeform/03-transform-freeform.jpg`

#### Non-Uniform Transform

**Technique** : En mode Freeform, étirer le calque **dans n'importe quelle direction sans
conserver le ratio d'origine** (ex : carré → rectangle en tirant un seul côté). **Glisser un
nœud bleu** (n'importe lequel) démarre la transformation ; **l'image s'ancre au nœud
opposé**. **Glisser un nœud coin** = transformation horizontale **et** verticale
simultanément (résultat le plus rapide).

**Images** : `transform/transform-freeform/04-transform-freeform.jpg`

#### Uniform Transform (raccourci depuis Freeform)

**Technique** : Sans changer de mode, un raccourci permet de **scaler en conservant le ratio
d'origine** tout en restant dans le mode Freeform (bascule ponctuelle implicite).

**Images** : `transform/transform-freeform/05-transform-freeform.jpg`

#### Quick Scale (transform from middle)

**Technique** : **Pinch dedans** la bounding box = scale **uniforme**. **Ancrage exact au
milieu** de la boîte : le contenu grandit/rétrécit depuis ce point central.

**Images** : `transform/transform-interface-gestures/04-transform-interface-gestures.jpg`,
`[icône geste brush-library]`

---

### Uniform — .../transform/transform-uniform

#### Move

**Technique** : *Touch and drag* n'importe où (dedans/dehors de la boîte).

**Images** : `transform/transform-uniform/01-transform-uniform.jpg`, `[icône geste 1-finger]`

#### Snapping (rappel)

**Technique** : Identique à Freeform (lignes bleues/jaunes, Magnetics, renvoi à *Snapping*).

**Images** : `transform/transform-uniform/03-transform-uniform.jpg`

#### Uniform Transform — Quick Scale (transform from middle)

**Technique** : *Pinch* dedans la boîte = scale uniforme, **ancrage au milieu exact** de la
boîte (grandit/rétrécit depuis le centre).

**Images** : `transform/transform-freeform/04-transform-freeform.jpg`,
`transform/transform-interface-gestures/04-transform-interface-gestures.jpg`,
`[icône geste brush-library]`

#### Uniform Transform — Nodes (transform from corners or sides)

**Technique** : Glisser **n'importe quel nœud coin ou côté** de la bounding box = scale
**uniforme** (ratio préservé automatiquement, contrairement à Freeform). **Ancrage au nœud
opposé** : le contenu grandit/rétrécit depuis ce point.

**Images** : `transform/transform-uniform/07-transform-uniform.jpg`

---

### Distort — .../transform/transform-distort

#### Move

**Technique** : Glisser un doigt n'importe où (dedans/dehors). Astuce : tap hors boîte pour
nudger par incréments.

**Images** : `transform/transform-distort/01-transform-distort.jpg`, `[icône geste 1-finger]`

#### Distort

**Technique** : Tap le bouton **Distort** → glisser **n'importe quel nœud coin** crée une
perspective instantanée en manipulant les coins **indépendamment** (simule de regarder un
objet « droit devant » puis de l'incliner en angle fuyant, pour mimer une surface 3D).

**Raccourci depuis Freeform** : *press-and-hold* un nœud coin en mode Freeform → notification
**« Distort »** en haut de l'écran → mode Distort actif **tant que le doigt reste posé** ;
relâcher revient à Freeform.

**Images** : `transform/transform-distort/03-transform-distort.jpg`

#### Shear

**Technique** : Bouton **Distort** actif → glisser **n'importe quel nœud latéral** (côté)
incline/crée de la profondeur (cisaillement). **Magnetics activé** restreint ce mouvement à
**un seul axe**.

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

**Images** : `transform/transform-warp/01-transform-warp.jpg`, `[icône geste left-point]`

#### Node Control (superposition front/middle/back)

**Technique** : **Tap un nœud** invoque des **contrôles positionnels** : déplacer ce nœud
vers **front, middle ou back**. Ces positions déterminent si ce point du mesh **passe
au-dessus ou en dessous** d'autres parties (ordre de recouvrement local). **Sans invoquer ce
menu**, un nœud déplacé passe **au front par défaut**.

**Images** : `transform/transform-warp/03-transform-warp.jpg`, `[icône geste 1-finger]`

#### Advanced Mesh

**Technique** : Bouton **Advanced Mesh** dans la Transform toolbar → invoque des nœuds
**supplémentaires à chaque intersection** de la grille du mesh, pour un contrôle fin
point-par-point plutôt qu'en glissant des sections entières.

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

**Images** : `transform/snapping/01-snapping.jpg`

#### Distance

**Technique** : Slider en **pixels**, contrôle la distance à laquelle un objet/guide doit se
trouver avant l'accroche. Deux bornes explicites :
- **1 (Distance)** : accroche seulement à **1 pixel** de distance d'un point d'alignement
  (ex : axe central horizontal) — nécessite une précision quasi parfaite avant d'accrocher.
- **50 (Distance)** : le contenu **« saute »** (jump) et s'accroche à tout guide/objet dans un
  rayon de **50 pixels** — l'objet peut être assez loin avant d'accrocher.

#### Velocity

**Technique** : Slider contrôlant le **seuil de vitesse** de déplacement en dessous duquel
les guides d'accroche s'activent. Valeurs :
- **None** : le contenu glisse librement, **aucun guide** ne s'active jamais.
- **Valeur basse** : les guides ne s'activent que si le déplacement est **lent**.
- **Max Velocity** : les guides s'activent **quelle que soit la vitesse**, sauf déplacement
  très rapide (« unless you are moving it quickly »).

**Conseil du manuel** : expérimenter Distance + Velocity ensemble pour trouver la sensibilité
qui convient.

#### Magnetics

**Technique** : Toggle **indépendant** de Snapping (« a separate feature to Snapping »),
utilisable seul ou combiné. Activé, il permet de faire glisser/scaler le contenu **le long
d'un seul axe**. **Définir l'axe** : glisser (dedans ou dehors de la bounding box) dans une
direction quelconque — l'axe **tente de se verrouiller par incréments de 15°**.

**Astuce du manuel** : en glissant le long d'un axe, **maintenir un second doigt** posé sur le
canvas **verrouille le mouvement** de l'objet sur cet axe **uniquement**.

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

#### Interpolation Methods (sélecteur)

**Technique** : Icône **ronde**, 2ᵉ depuis la droite de la Transform bar. **Défaut = Bilinear**
(à noter : la page *Interface and Gestures* dit le défaut général est *Nearest* — divergence
entre les deux pages du manuel officiel, à signaler ; voir Note ci-dessous). Tap → 3 choix.
Le **libellé** de l'icône change selon le mode actif, le **glyphe graphique reste identique**.

**Images** : `transform/transform-interpolate/01-transform-interpolate.jpg`, `[icône geste 1-finger]`

#### Nearest Neighbor

**Technique** : Méthode la **plus simple et la plus rapide**. Ne considère **qu'un seul pixel
de chaque côté** du bord lors du calcul du résultat transformé. Peut donner un résultat
**crénelé/dentelé** (jagged). Recommandé pour une **transformation simple et unique, rapide**.

#### Bilinear

**Technique** : Considère une **zone de 2×2 pixels** entourant le point d'interpolation ;
calcule une **moyenne pondérée** des 4 pixels voisins. Traitement plus long que Nearest, mais
résultat généralement **plus lisse**.

#### Bicubic

**Technique** : Considère une zone de **16 pixels environnants (4×4)**, en donnant **plus
d'importance** aux pixels les plus proches du bord. La plus **lente** des trois méthodes, mais
offre le résultat **le plus lisse et le plus précis**.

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

**Images** : `adjustments/adjustments-interface/01-adjustments-interface.jpg`, `[icône geste 1-finger]`

#### Adjustments Menu (structure générale)

**Technique** : Menu divisé en **deux types** : **Adjustments** (couleur) et **Filters**
(manipulation de pixels/effets spéciaux). Le menu dédie sa **moitié haute** à 4 outils de
couleur, sa **moitié basse** à 11 filtres. Tap un outil → activation ; puis application via la
barre du bas (Adjustments) ou via gestes à l'écran (Filters). **Une adjustment activée
affecte le calque primaire courant.**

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

**Images** : `adjustments/adjustments-interface/04-adjustments-interface.jpg`,
`adjustments/adjustments-interface/05-adjustments-interface.jpg`

#### Les 4 Adjustments (résumé, chacun détaillé sur sa page dédiée)

**Technique** : Hue/Saturation/Brightness (sliders simples), Color Balance (sliders +
Highlights/Midtones/Shadows), Curves (graphe + histogramme), Gradient Map (dégradés
préréglés/personnalisés).

#### Les 11 Filters (résumé, chacun détaillé sur sa page dédiée)

**Technique**, dans l'ordre du manuel : Gaussian Blur, Motion Blur, Perspective Blur, Noise,
Sharpen, Bloom, Glitch, Halftone, Chromatic Aberration, Liquify, Clone.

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

**Images** : `adjustments/adjustments-blur/01-adjustments-blur.jpg`, `[icône geste 1-finger]`

#### Motion Blur

**Technique** : Accès *Adjustments → Motion Blur*. Glisser **dans n'importe quelle direction**
(y compris diagonale) définit **à la fois** l'intensité et la **direction** du flou (flou
« streaky », effet de vitesse). Barre bleue « Slide to adjust », **défaut = 0 %**.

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

**Images** : `adjustments/adjustments-blur/05-adjustments-blur.jpg`,
`adjustments/adjustments-blur/06-adjustments-blur.jpg`

---

### Noise — .../adjustments/adjustments-noise

#### Touch Controls (intensité)

**Technique** : Accès *Adjustments → Noise*. Randomise luminosité/couleur des pixels du
calque. Glisser **droite/gauche** sur le canvas. Barre en haut titrée **« Noise »**, affiche
le %. **Défaut = 0 % Noise**. Droite = augmente, gauche = diminue.

**Images** : `adjustments/adjustments-noise/01-adjustments-noise.jpg`, `[icône geste 1-finger]`

#### Noise Style Buttons

**Technique** : **3 styles** :
- **Clouds** : bruit le plus **grossier**, aspect « nuageux » à grande échelle.
- **Billows** : similaire à Clouds mais avec un effet « billowing » — plus **fin et texturé**.
- **Ridges** : le plus **détaillé**, à grande échelle rappelle des reflets de lumière sur
  l'eau (bords plus « durs »).

#### Sliders (Scale / Octaves / Turbulence)

**Technique** :
- **Scale** : ajuste la **taille** du grain.
- **Octaves** : ajuste la **complexité** et ajoute du détail au bruit (couches superposées).
- **Turbulence** : **tord et déforme** le motif de bruit, ajoutant complexité et détail
  supplémentaires.

#### Channel Buttons

**Technique** : **3 boutons** pour la couleur du bruit et le mode Additive :
- **Single** : bruit **monochrome** noir & blanc.
- **Multi** : bruit **multicolore**.
- **Additive** : toggle on/off. **Activé** = le bruit devient **transparent**, laisse
  transparaître l'image même à **100 %**. **Désactivé** = bruit **opaque**, masque
  complètement l'image à 100 %.

**Images** : `adjustments/adjustments-noise/03-adjustments-noise.jpg`

---

### Sharpen — .../adjustments/adjustments-sharpen

#### Touch Controls

**Technique** : Accès *Adjustments → Sharpen*. Crée des **transitions dures** clair/sombre
pour un rendu plus net/focus. Glisser **droite/gauche**. Barre bleue « Slide to adjust »,
**défaut = 0 %**, **plage implicite jusqu'à 100 %** (cohérent avec les autres filtres de la
section, non chiffrée explicitement sur cette page précise mais la borne haute n'est pas
donnée non plus — traitement identique aux autres barres « Slide to adjust »).

**Images** : `adjustments/adjustments-sharpen/01-adjustments-sharpen.jpg`, `[icône geste 1-finger]`,
`adjustments/adjustments-sharpen/03-adjustments-sharpen.jpg`

---

### Bloom — .../adjustments/bloom

#### Touch Controls (intensité principale)

**Technique** : Accès *Adjustments → Bloom*. Glisser **droite/gauche**. Barre titrée
**« Bloom »**, **défaut = 0 %**. **Bas %** = seules les zones les plus **claires** émettent une
lueur. Plus le slider monte, plus le Bloom **s'étend vers les tons sombres**.

**Images** : `adjustments/bloom/01-bloom.jpg`, `[icône geste 1-finger]`

#### Transition

**Technique** : Contrôle **quels tons** reçoivent le Bloom. **0 %** = Bloom appliqué à
**tous** les tons. Vers la **droite** = réduit progressivement le Bloom sur les tons **sombres
et moyens** (effet plus sélectif, réservé aux tons clairs).

#### Size

**Technique** : Ajuste la **taille et le flou des bords** du Bloom (étalement/douceur de la
lueur).

#### Burn

**Technique** : Ajuste l'**intensité** globale du Bloom.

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

**Images** : `adjustments/halftone/01-halftone.jpg`, `[icône geste 1-finger]`

#### Interface (3 styles)

**Technique** :
- **Full Color** : trame **couleur**, fond conservant les couleurs d'origine — effet façon
  impression magazine.
- **Screen Print** : trame **couleur**, **blanc traversant l'arrière-plan** — effet façon
  sérigraphie.
- **Newspaper** : trame en **niveaux de gris** — effet façon impression journal.

**Images** : `adjustments/halftone/03-halftone.jpg`

---

### Chromatic Aberration — .../adjustments/chromatic-aberration

> Réplique un halo bleu/rouge subtil de type objectif photo. **2 modes** : **Perspective**
> (point focal radial) et **Displace** (glissé directionnel uniforme).

#### Perspective Mode — Touch Controls

**Technique** : Barre **« Chromatic Aberration »**, défaut **0 %**. Droite = augmente la
séparation rouge/bleu ; gauche = diminue.

**Images** : `adjustments/chromatic-aberration/01-chromatic-aberration.jpg`,
`adjustments/chromatic-aberration/02-chromatic-aberration.jpg`

#### Perspective Mode — Focal Point

**Technique** : Un petit **cercle ombré** apparaît au **centre du canvas** à l'activation =
*Focal Point*. L'effet **rayonne depuis son centre**, s'exagérant à mesure qu'on s'en
éloigne. **Touch and drag le point blanc central** pour le repositionner — **plaçable même
hors du canvas** (réduire le zoom du canvas pour accéder à cette zone, puis y glisser le
point).

**Images** : `adjustments/chromatic-aberration/03-chromatic-aberration.jpg`

#### Perspective Mode — Transition

**Technique** : Contrôle le **flou du bord** de l'effet qui rayonne depuis le point focal.
**0 %** = bord **doux/subtil**. **100 %** = bord **plus dur, plus défini**.

#### Perspective Mode — Fall off

**Technique** : Distance **radiale** depuis le point focal avant que l'effet ne s'applique.
**0 %** = effet appliqué **directement depuis le bord** du point focal. **100 %** = zone
**claire de délai** entre le point focal et le bord du canvas, avant que l'effet ne commence.

#### Displace Mode — Touch Controls

**Technique** : Pas de point focal — l'effet se dirige par un **glissé** définissant à la fois
**distance et direction** de la séparation rouge/bleu.

**Images** : `[icône geste 1-finger]`, `adjustments/chromatic-aberration/05-chromatic-aberration.jpg`

#### Displace Mode — Blur

**Technique** : Slider, **défaut 0 %** (zéro flou). Vers la droite = augmente **douceur et
flou** de l'effet.

#### Displace Mode — Transparency

**Technique** : Slider, **défaut 0 %** (zéro transparence). Vers la droite = **diminue** la
transparence de l'effet (contre-intuitif : augmenter la valeur rend l'effet **plus opaque**,
pas plus transparent — vérifié verbatim : « Moving the slider to the right will decrease the
Transparency »).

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

**Images** : `adjustments/adjustments-liquify/01-adjustments-liquify.jpg`, `[icône geste 1-finger]`

#### Touch Controls (pression)

**Technique** : Slider **Pressure** contrôle l'effet **maximal** applicable à pleine pression
Apple Pencil. **Au doigt**, l'effet appliqué est **toujours au maximum** réglé sur ce slider —
sans la variance de pression du Pencil.

#### Dynamics — Size / Pressure / Distortion / Momentum

**Technique** :
- **Size** : taille de la « brosse » Liquify — détermine la zone affectée.
- **Pressure** : force de l'effet selon la pression du Pencil.
- **Distortion** : introduit des **éléments chaotiques** — rend l'effet plus tordu/dentelé/
  torturé.
- **Momentum** : l'effet **continue après avoir levé** le doigt/stylet — comme si l'effet
  avait « dépassé » (overshot) le trait.

**Images** : `adjustments/adjustments-liquify/03-adjustments-liquify.jpg`,
`adjustments/adjustments-liquify/04-adjustments-liquify.jpg`

#### Adjust and Reset

**Technique** : Une fois des changements faits, les boutons **Adjust** et **Reset**
deviennent disponibles.
- **Adjust** : révèle le slider **Amount** — glisser vers la gauche **réduit la force** de
  l'effet déjà appliqué (a posteriori, non destructif tant qu'on n'a pas commité).
- **Reset** : annule les changements, **reste** dans l'interface Liquify.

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

**Images** : `adjustments/adjustments-clone/01-adjustments-clone.jpg`, `[icône geste 1-finger]`,
`adjustments/adjustments-clone/03-adjustments-clone.jpg`

#### Interface (sliders latéraux)

**Technique** : **Slider du haut** (sidebar) = taille de la zone **peinte** (destination) avec
l'outil Clone. **Slider du bas** = **force/intensité** de la fonction de clonage.

**Images** : `[icône geste left-point]`, `[icône geste pencil]`,
`adjustments/adjustments-clone/06-adjustments-clone.jpg`

---

## 3D Painting — https://help.procreate.com/procreate/handbook/3d-painting

> Section entièrement nouvelle (aucune image ni page pré-existante dans le dépôt avant ce
> relevé). Probablement hors périmètre direct d'Encre Infinie (moteur 2D vectoriel), mais
> plusieurs concepts (Texture Sets/Materials, Advanced Transform 3D, Lighting Studio) restent
> transposables ou instructifs pour de futures fonctionnalités (voir notes en bas de section).

### Overview (résumé de section)

**Technique** : « 3D Painting takes Procreate to a new dimension with the ability to paint
directly onto imported 3D models. Handcraft your own texture maps and then light them,
export them, or even bring them to life in AR. » 7 vignettes : Import, Basics, Interface &
Gestures, Layers, Transform, Lighting Studio, Share.

---

### Import — .../3d-painting/import

#### Activating 3D Painting

**Technique** : Il faut d'abord **importer un modèle 3D** dans la Gallery Procreate ;
sélectionner ce modèle l'ouvre **automatiquement** en interface 3D Painting. (Heads Up : sans
import préalable, impossible de voir l'interface 3D Painting.)

**Images** : `3d-painting/import/01-import.jpg`, `3d-painting/import/02-import.jpg`

#### Importable 3D Formats — .USDZ / .OBJ

**Technique** : Procreate importe **2 formats** :
- **.USDZ** : créé par Pixar, conçu principalement pour l'**AR**.
- **.OBJ** : un des formats 3D les plus répandus ; contient la géométrie du modèle, supporte
  un nombre **illimité de couleurs**.

**Contrainte impérative (Heads Up)** : tout .USDZ ou .OBJ à peindre **doit** avoir une **UV
map** attachée.

#### Import — méthodes

**Technique** : 3 voies d'import (**plusieurs modèles importables à la fois, mais un seul
peint à la fois**) :
1. **Import from Files** : tap **Import** dans le menu Gallery (coin sup. droit) → ouvre
   l'app Files → naviguer → tap le fichier.
2. **Drag and Drop from Files** : *Hold* sur un fichier .USDZ/.OBJ dans Files → *drag* dans
   Procreate. **Multi-sélection** possible : sélectionner un fichier, **tap** d'autres
   fichiers pour les empiler, puis glisser le tout d'un coup. Un **dossier** OBJ + textures
   (Color, Roughness, Metallic, Ambient Occlusion, Normal) peut être glissé en bloc.
3. **AirDrop** : recevoir un .USDZ/.OBJ depuis un autre appareil Apple → accepter → choisir
   Procreate pour ouvrir.

Dans tous les cas : ouverture **automatique** en 3D Painting + apparition dans la Gallery.

**Images** : `[icône geste 1-finger]`, `3d-painting/import/04-import.jpg`

#### Model pack

**Technique** : Pack de modèles 3D prêts à peindre, fourni par Procreate. Téléchargement :
**Actions → Help → Download 3D model pack**. Tap un des fichiers téléchargés → ouverture +
activation automatique du 3D Painting.

**Images** : `3d-painting/import/05-import.jpg`

---

### Basics — .../3d-painting/basics

#### UV Maps (concept fondamental)

**Technique** : Une **UV map** est une **représentation 2D à plat** de la surface d'un modèle
3D — analogie du manuel : « comme un morceau de tissu fin parfaitement taillé » enveloppant
le modèle. **Condition bloquante** : impossible de peindre sur un modèle 3D dans Procreate
**sans** UV map. Tous les modèles 3D n'en contiennent pas ; et même quand une UV map existe et
s'importe correctement, elle n'est pas forcément **de bonne qualité pour la peinture** — un
modèle téléchargé peut présenter des **trous, parties manquantes ou zones qui se
chevauchent**, le modeleur n'ayant pas nécessairement conçu le modèle pour être peint.

**Images** : `3d-painting/basics/01-basics.jpg`

#### 3D Painting in Procreate (test pratique)

**Technique** : Peindre sur une UV map fonctionne **comme sur un canvas 2D classique**.
Astuce de dépannage : si aucune couleur n'apparaît, **taper** la zone visée jusqu'à ce qu'elle
**clignote brièvement en bleu**, puis repeindre — la couleur devrait alors apparaître. Un
modèle 3D adapté contient **au moins un Base Layer** ; peindre l'affecte, ainsi que le Base
Layer sélectionné dans le panneau Layers. On peut créer ses **propres calques** pour peindre
sans affecter le Base Layer (méthode non-destructive recommandée).

---

### Interface & Gestures — .../3d-painting/interface-gestures

#### Activate

**Technique** : Le mode 3D Painting **ne s'active que** si au moins un modèle 3D a été
importé ; le sélectionner dans la Gallery ouvre automatiquement l'interface.

#### Basic Interface — 3D Model

**Technique** : Le **modèle 3D est le canvas**. On peint dessus avec **Paint, Smudge, Erase**
comme en 2D. **Tous les Adjustments fonctionnent sauf Blur, Liquify et Clone** (liste
d'exclusion explicite et exhaustive du manuel). Le modèle se **déplace, pivote, zoome**
librement pour accéder à toutes ses faces ; **tap** sélectionne une partie précise du modèle
à peindre.

**Images** : `3d-painting/interface-gestures/01-interface-gestures.jpg`,
`3d-painting/interface-gestures/03-interface-gestures.jpg` *(alt : capture partagée avec Actions/Canvas)*

#### Basic Interface — Background

**Technique** : Le fond derrière le modèle **n'est pas peignable** — c'est un espace 3D vide,
comparable à une pasteboard autour d'un canvas 2D. On **ne peut pas peindre le fond**, mais on
peut **changer l'environnement** (renvoi à *Lighting Studio*).

#### Basic Interface — Layers

**Technique** : Le panneau Layers en 3D montre les **jeux de textures (Texture Sets)** qui
enveloppent le modèle. Un objet simple = un seul Texture Set ; un objet complexe peut en
avoir plusieurs. **Calques additionnels** possibles pour peindre sans affecter le Base Layer
d'origine (non-destructif). **Layer Options** (masking, blend modes) fonctionne **de la même
façon** qu'en 2D. Détails complets → page *Layers* dédiée.

**Images** : `3d-painting/interface-gestures/04-interface-gestures.jpg`

#### Actions Interface (changements en 3D)

**Technique** : En 3D Painting, certaines options du menu **Actions** changent : **Canvas**,
**Share** et **3D** ont des options **propres à la 3D**. Heads Up : l'icône **Video Actions**
est **remplacée** par une icône **3D Actions**.

#### Canvas — Reference (companion)

**Technique** : Accès **Actions → Canvas → Reference** (toggle on). Un **panneau flottant**
apparaît par-dessus le canvas ; **déplaçable** (glisser la barre du haut) et **redimensionnable**
(glisser les coins). **3 vues** :
- **2D** : affiche la vue **à plat** de tous les calques visibles du Texture Set sélectionné —
  utile pour voir l'effet du 3D painting sur la texture plate. (Heads Up : plusieurs Texture
  Sets possibles par modèle → bien vérifier le bon set est sélectionné.)
- **3D** : affiche le modèle 3D **tel qu'il apparaît** sur le canvas — utile en zoom serré
  pour garder une vue d'ensemble.
- **Image** : affiche une **image importée** comme référence externe (reproduire un look/
  une texture depuis une image de référence).

**Comportement d'interaction** : en mode 3D, on peut zoomer/déplacer/pivoter le contenu du
Reference companion **comme sur le canvas principal** ; en mode 2D, seuls zoom et déplacement
sont possibles. **Toute interaction fait disparaître** la barre du haut et les boutons du
panneau ; **taper n'importe où** sur le Reference companion les fait réapparaître.

**Astuce du manuel** : le Reference companion reste visible **même dans Lighting Studio** —
utile pour caler l'éclairage sur des angles précis.

**Images** : `3d-painting/interface-gestures/06-interface-gestures.jpg`,
`[icône geste brush-library]`, `3d-painting/interface-gestures/08-interface-gestures.jpg`

#### Canvas Information

**Technique** : Accès **Actions → Canvas → Canvas Information**, divisé en 2 :
- **About this artwork** : nom de l'œuvre, panneau de **signature** (photo/avatar
  attachable), dates **de création** et **de modification**.
- **Statistics** : **Total Strokes Made**, **Tracked time**, **Total file size**.

#### 3D (panneau Actions dédié)

**Technique** : 4 options : **Show 2D texture**, **Paint through mesh**, **Edit lighting &
environment**, **View in AR**.
- **Show 2D Texture** : toggle → affiche la vue 2D à plat des calques visibles du Texture Set
  sélectionné (Heads Up : idem, bien choisir le bon set).
- **Paint Through Mesh** : toggle (**Actions → 3D → Paint through mesh**) — utile quand une
  partie du modèle qu'on veut peindre est **masquée par un autre mesh**.
- **Edit Lighting & Environment** : ouvre le **Lighting Studio** complet (Gallery → Actions →
  3D → Edit lighting & environment).
- **View in AR** : place la création finie **en réalité augmentée** dans le monde réel
  (Actions → 3D → View in AR).

**Images** : `[icône geste 1-finger]`, `3d-painting/interface-gestures/10-interface-gestures.jpg`

#### Gestures — Paint / Smudge / Erase

**Technique** : Nécessite un **Apple Pencil**, OU l'activation de **« 3D painting with
finger »** dans Preferences (**Actions → Prefs → Gesture Controls → General → Enable 3D
painting with finger**). **Heads Up** : activer la peinture au doigt impose alors de
**maintenir le bouton Modify** du slider de brosse pour pouvoir **pivoter** le modèle (le
doigt seul servant désormais à peindre, pas à naviguer).

#### Gestures — Move

**Technique** : **Deux doigts**, glisser dans une direction quelconque = déplace le modèle 3D.

#### Gestures — Rotate

**Technique** : **Un doigt**, glisser = pivote le modèle dans n'importe quelle direction pour
accéder à toutes les surfaces. **Astuce** : un **swipe rapide** fait « tourner » l'objet sur
son inertie (effet de spin).

**Images** : `3d-painting/interface-gestures/11-interface-gestures.jpg`,
`3d-painting/interface-gestures/12-interface-gestures.jpg`

#### Gestures — Pinch to Zoom / Quick-Pinch to Fit to Screen

**Technique** : **Pinch** classique (rapprocher = dézoomer, écarter = zoomer). **Quick-Pinch**
= même geste mais **rapide** → ramène l'objet à une taille confortable pour l'écran. Heads Up :
Quick-Pinch **ne restaure pas l'orientation d'origine** du modèle, seulement son échelle/
position à l'écran.

#### Gestures avancés — Tap to select mesh

**Technique** : **Un tap unique** sur une partie du modèle 3D fait **flasher en bleu** le mesh
associé à cette zone, et le **sélectionne** — ainsi que le **dernier calque actif** de ce
Texture Set — **sans ouvrir le panneau Layers**. Comportement assimilable à un **clipping
mask 3D** : on ne peint que dans la zone du mesh tapé.

**Astuce** : créer un nouveau calque **avant** d'utiliser Tap to select mesh évite de
repeindre par-dessus des calques existants.

**Images** : `[icône geste left-point]` (× plusieurs occurrences documentant ce geste)

#### Gestures avancés — Modify button + tap to select all meshes

**Technique** : **Maintenir le bouton Modify** puis **taper** une zone du modèle → **tous les
meshes** du Texture Set entier flashent en bleu = **sélection globale** du set entier (+
dernier calque actif), toujours sans ouvrir le panneau Layers.

#### Gestures avancés — Move the center of focus

**Technique** : Le **centre de focus** = l'axe sur lequel le modèle 3D pivote. **Par défaut au
centre exact** du modèle, **déplaçable n'importe où**. Il se **réajuste automatiquement** à
chaque **pinch à deux doigts pour zoomer** : le nouveau centre = point médian entre les deux
doigts au moment du dernier contact du pinch.

---

### Layers — .../3d-painting/layers

#### Interface (vocabulaire de base)

**Technique** : Chaque modèle 3D contient **au moins un Texture Set**, composé d'un **Mesh**,
un **Base Layer**, et un jeu de **Materials** (Color/Metallic/Roughness). Le vocabulaire
générique des calques 2D (déjà expliqué dans la page *Interface* de la section Layers) reste
valable en base ; cette page documente les **différences propres à la 3D**.

**Images** : `3d-painting/layers/01-layers.jpg`

#### Create Layer

**Technique** : Bouton **+** en haut à droite du panneau Layers, identique au 2D. Tap **+**
pour ajouter un calque sur lequel peindre sans affecter les Base Layers existants.

#### Texture Set

**Technique** : Contient **tous les meshes et calques** d'un modèle 3D ; chaque calque à
l'intérieur possède son propre jeu de Materials. Un modèle complexe peut contenir
**plusieurs** Texture Sets (pour des sous-parties du modèle). Sélectionner un Mesh, un Layer
ou un Material à l'intérieur d'un Texture Set **active** ce Texture Set.

#### Mesh

**Technique** : Un modèle 3D est découpé en **meshes** au sein d'un Texture Set. Un Mesh
définit une **zone de peinture** — analogue 3D d'un **clipping mask** classique : on peint
dans la zone masquée du mesh sans affecter le reste. **Tous les meshes d'un même Texture Set
partagent** le même Base Layer et les mêmes calques additionnels.

#### Base Layer

**Technique** : Contient les infos **Color, Metallic, Roughness** d'origine du modèle importé
(couleurs/texture visibles dès l'import). Chaque Texture Set a **son propre** Base Layer,
partagé par tous ses meshes. Le Base Layer est **masqué par le mesh sélectionné** (il « se
groupe » visuellement sous le mesh actif), mais reste **partagé** avec tous les meshes du set
en permanence. **Peindre directement sur le Base Layer affecte les couleurs/textures
d'origine** — recommandation : créer un calque additionnel pour un travail non-destructif.
Tout Blend Mode 2D est applicable au Base Layer. **Note** : un fichier .OBJ peut avoir des
Meshes **sans** Base Layer du tout.

#### Additional Layer

**Technique** : Tout calque **ajouté par l'utilisateur** à un Texture Set, partagé par tous
les meshes de ce set. Sert à peindre des Materials (Color/Roughness/Metallics) **sans**
affecter le Base Layer. Tout Blend Mode et toute action du menu **Layer Options** 2D
s'appliquent normalement.

#### Materials Icon (3 matériaux par calque)

**Technique** : Différence structurelle majeure vs 2D : chaque calque contient **3
Materials** — **Color, Roughness, Metallics**. Tap l'**icône Materials** du calque → révèle
ces 3 sous-entrées sous le calque ; retap pour les masquer. **3 origines possibles** pour
l'info Materials : fournie avec le modèle **.USDZ** à l'import ; fournie par une **brosse
Procreate** contenant des infos Roughness/Metallics (une brosse sans ces infos ne peint que le
Color) ; ou peinte **directement** sur chaque Material individuellement (comme peindre un
layer mask).

#### Materials — Color / Roughness / Metallics

**Technique** :
- **Color** : information colorimétrique complète (spectre plein).
- **Roughness** : valeurs en **niveaux de gris**, de **glossy (noir)** à **matte (blanc)** ;
  peut contenir de la texture via le **grain** d'une brosse.
- **Metallics** : valeurs en **niveaux de gris**, de **non-métallique (noir)** à
  **métallique (blanc)** ; peut contenir de la texture via une **image source**.

Sélectionner un Material (tap) restreint tout ce qu'on peint ensuite à **ce seul canal**.

#### Material Options

**Technique** : Chaque Material dispose d'un menu réduit propre : **Select, Copy, Fill Layer,
Clear, Invert**. Accès : tap le calque → tap **Materials Icon** → tap le Material voulu (le
sélectionne) → **retap** ce Material → menu Material Options.
- **Select** : sélectionne tout le contenu du Material dans le mesh actif.
- **Copy** : copie le Material actif dans le presse-papiers (réutilisable dans un autre
  calque Material, un autre canvas Procreate, un email ou une autre app).
- **Fill Layer** : remplit **tout** le Material avec la couleur courante (écrase le contenu
  existant).
- **Clear** : vide entièrement le Material et **remet l'opacité à 100 %**.
- **Invert** : inverse les couleurs du Material actif ; répéter l'opération restaure les
  teintes d'origine.

**Note additionnelle (Heads Up)** : Procreate importe aussi les Materials **Ambient
Occlusion** et **Normal**, mais ceux-ci **ne sont ni accessibles ni éditables** via les
calques. Ils **s'exportent tout de même**, avec Color/Roughness/Metallics, via **Share
Textures** (Actions → Share).

---

### Transform — .../3d-painting/transform

> Partage certaines options avec le Transform 2D (Flip, Rotate 45°, Interpolation, Reset),
> mais la 3ᵉ dimension introduit des modes **exclusifs** : **Automatic**, **Advanced**,
> **Projection**.

#### Transform Button + sélection visible uniquement

**Technique** : Icône flèche, barre du haut. **Différence majeure vs 2D** : le Transform 3D
ne sélectionne **que le contenu visible directement face à la caméra** sur le canvas — tout
ce qui est **positionné derrière** le modèle et non visible **n'est ni sélectionné ni
transformable**. Pour isoler un élément précis avant de le transformer : faire d'abord une
**sélection** (outil Selection), puis tap **Transform**.

**Images** : `3d-painting/transform/01-transform.jpg`

#### Bounding Halo

**Technique** : Équivalent 3D de la bounding box 2D — un **halo** avec un **contour blanc
plein** et une **ombre portée dégradée** (feathered shadow), épousant la forme du contenu à
l'intérieur.

#### Automatic (mode par défaut)

**Technique** : Méthode simple de scale/move/rotate, **restreinte aux meshes sélectionnés**
du Texture Set. **Glisser dedans le halo** = déplace le contenu. **Préserve automatiquement
le ratio d'origine** (contrairement au Freeform 2D — ici pas de mode non-uniforme direct).
**Pinch-zoom dedans ou dehors le halo** = scale. **Pinch-twist dedans le halo** = rotation
manuelle.

#### Advanced (+ détachement)

**Technique** : Méthode plus poussée en **espace 3D réel**, permet en plus de **détacher** le
contenu de la surface du mesh. Tap **Advanced** → interface dédiée : **anneau blanc**, avec
une **sphère bleue** et **deux cubes bleus** à l'intérieur. Fonctionne **attaché ou détaché**
de la surface ; permet **scale non-uniforme horizontal/vertical**, rotation en **espace 3D**,
en plus du scale/move/rotate standard.

**Images** : `3d-painting/transform/02-transform.jpg`

#### Advanced Interface — Uniform Scale and Rotate (anneau blanc)

**Technique** :
- **Uniform Scale** : tap n'importe où sur l'**anneau** puis glisser. **S'éloigner du centre**
  = agrandit. **Se rapprocher du centre** = réduit. **Glisser au-delà du centre** = le contenu
  rétrécit, **se retourne (flip)**, puis recommence à grandir en s'éloignant à nouveau.
- **Rotate** : tap sur l'anneau puis **tourner autour du cercle blanc** = fait pivoter le
  contenu.

#### Advanced Interface — Move and Detach (le « puck »)

**Technique** : Au centre de l'anneau blanc, un **puck 3D blanc** (petit disque). **Tap and
drag** = déplace le contenu **sur la surface** du mesh. **Tap le puck** → invoque le bouton
**Detach** → tap → le puck se **transforme en double cône blanc** ; **tap and drag** ce double
cône = mouvement **libre en espace 3D**, plus contraint à la surface. **Tap le double cône** →
bouton **Attach** → tap (ou tap **Automatic**) → **rattache** le contenu à la surface la plus
proche (Heads Up : si le contenu détaché devient invisible, le réattacher le replace
automatiquement sur la surface la plus proche pour le rendre visible).

#### Advanced Interface — 3D Rotate (sphère bleue)

**Technique** : Sphère bleue au centre, au-dessus du puck. **Tap and drag** = pivote **l'angle
de projection** du contenu sélectionné — utile pour projeter du contenu sur des angles
prononcés du modèle 3D.

#### Advanced Interface — Vertical / Horizontal Scale (2 cubes bleus)

**Technique** : Deux **cubes bleus** à l'intérieur de l'anneau — un en **haut** (Vertical
Scale), un à **droite** (Horizontal Scale). Chacun **scale non-uniformément** sur son axe
propre. Même comportement de flip au-delà du centre que pour Uniform Scale : s'éloigner du
centre = agrandit ; s'en approcher = réduit ; **passer le centre** = rétrécit puis
recommence à grandir (sans « flip » visuel mentionné explicitement ici, contrairement à
Uniform Scale).

#### Flip / Rotate 45° / Interpolation / Reset (partagés avec 2D)

**Technique** : Identiques à la page 2D *Interface and Gestures* — Flip Horizontal/Vertical,
Rotate 45° (incréments fixes), sélecteur Interpolation (Nearest/Bilinear/Bicubic, icône ronde
inchangée, libellé qui change), Reset (+ Undo/Redo 2/3 doigts, Simplified Undos).

#### Projection — Bidirectional

**Technique** : Analogie du manuel : Transform agit « comme un projecteur » projetant une
image sur la surface d'un objet. **Bidirectional** (toggle) active un **second projecteur**
pointant à **180°** dans la direction exactement opposée. Exemple concret du manuel : peindre
sur le mur d'une brique — sans Bidirectional, la transformation reste sur la **face avant**
du mur ; avec Bidirectional **activé**, elle s'étend **aussi** à la surface **directement
derrière** cette face (l'arrière du mur).

#### Projection — Projection Depth

**Technique** : Slider qui **étire du contenu 2D à travers un 3ᵉ plan** (profondeur) —
utile pour transformer du contenu à travers une surface **non-plane**. Exemple du manuel :
peindre le côté d'une brique, puis transformer normalement = la couleur reste en 2D sur le
côté seul ; **augmenter Projection Depth** = la couleur s'étend **aussi** sur le dessus et le
dessous de la brique. Un **cadre filaire 3D** (wire-frame box) encercle le contenu et
augmente/diminue en profondeur pour visualiser jusqu'où le transform se projette.

---

### Lighting Studio — .../3d-painting/lighting-studio

#### Accès et mise en scène initiale

**Technique** : **Actions → 3D → Edit lighting & environment**. Le modèle apparaît sur un
**plan de sol 3D quadrillé (gridded ground plane)**, avec **2 lumières blanches** déjà en
place au-dessus. Mêmes gestes de navigation qu'en 3D Painting (move/zoom/rotate).

**Images** : `3d-painting/lighting-studio/01-lighting-studio.jpg`

#### Interface — Cancel / Add Light / Environment / Done / Reference

**Technique** :
- **Cancel** : quitte Lighting Studio **sans** ajouter d'éclairage, retour au 3D Painting.
- **Add Light** : ajoute une source lumineuse, **jusqu'à 4 au total**.
- **Environment** : ouvre le panneau Environment (voir plus bas).
- **Done** : enregistre les réglages d'éclairage et revient au 3D Painting.
- **Reference** : le Reference companion (2D/3D) reste utilisable ici. **Limite documentée**
  (Heads Up) : les changements de Lighting Studio ne sont visibles **que** dans la vue **3D**
  du Reference companion (pas en vue 2D à plat).

#### Lighting — Light Source (cube), Hue, Saturation, Intensity

**Technique** : Chaque source lumineuse est représentée par un **cube**. **Tap-and-hold puis
drag** pour déplacer une source (effet visible en temps réel sur le modèle). **Tap** le cube →
panneau **Light Settings** :
- **Hue** : slider sur **360°** du spectre de teinte. **Condition** : nécessite un minimum de
  **Saturation** pour que Hue ait un effet visible.
- **Saturation** : **0 %** = aucune couleur (blanc pur) ; **Max = 100 %** de saturation de la
  teinte choisie.
- **Intensity** : fonctionne comme un **variateur (dimmer)** — **0 %** = aucune lumière
  (noir) ; **Max** = pleine intensité.
- **Delete** : supprime le cube lumineux de la scène.
- **Duplicate** : copie exacte de la source lumineuse. **Limite** : maximum **4 sources** au
  total, Duplicate inclus.

**Images** : `3d-painting/lighting-studio/02-lighting-studio.jpg`

#### Environment — Show Environment / Exposure / 10 (ou 11 ?) préréglages

**Technique** : L'Environment = « la pièce » dans laquelle l'objet est placé — intérieur,
extérieur, nuit, jour. Elle **éclaire la scène**, affecte les **réflexions** sur le modèle, et
peut contenir des lumières additionnelles placées dedans.

- **Show Environment** : toggle bascule entre l'**espace neutre noir** de Lighting Studio et
  la **représentation floutée** de l'environnement choisi.
- **Exposure** : slider **0 % → 500 %**, mimant les réglages **vitesse d'obturation/
  ouverture** en photographie. **0 %** = obscurité totale ; **500 %** = exposition
  extrêmement lumineuse.
- **Environnements** : le texte annonce **« 11 different indoor and outdoor environments »**,
  mais la **liste effectivement énumérée n'en compte que 10** — vérifié dans le HTML brut
  (`<ol>` à 10 `<li>`, aucun élément manquant côté extraction) : **Studio, Savage, Auditorium,
  City, Nightlife - Portside, Industrial, Sunrise, Beach, Mountain, Daytime**. **Incohérence
  du manuel officiel lui-même** (11 annoncés, 10 listés), à signaler telle quelle.
- On **ne voit pas** l'environnement en arrière-plan direct, mais il est visible dans les
  **réflexions** sur le modèle, et affecte les conditions d'éclairage perçues en changeant
  d'environnement.

**Astuce du manuel** : pour voir le matériel source de chaque environnement, peindre un objet
très réfléchissant, l'amener en Lighting Studio, zoomer et changer d'environnement.

**Images** : `3d-painting/lighting-studio/03-lighting-studio.jpg`

---

### Share — .../3d-painting/share

> **3 grandes catégories** de partage : **Share Model** (formats 3D), **Share Image**
> (image/vidéo), **Share Textures** (textures à plat).

#### Share Model — Procreate / USDZ / OBJ

**Technique** : Accès **Actions → Share**.
- **Procreate** : exporte modèle 3D + œuvre dans un format réutilisable par d'autres
  utilisateurs Procreate.
- **USDZ** : réutilisable par d'autres apps 3D sur macOS/iPadOS/iOS. **Astuce** : bien adapté
  aux applications **AR**.
- **OBJ** : exporté comme **dossier** contenant le modèle 3D + textures associées + fichiers
  d'œuvre, utilisable par d'autres applications 3D. Format très répandu, **largement utilisé
  en impression 3D**.

**Images** : `3d-painting/share/01-share.jpg`

#### Share Image — JPEG / PNG / TIFF

**Technique** : Toute image/vidéo exportée **inclut l'éclairage et l'environnement** en
cours ; l'image reflète l'**espace de travail courant** (dernier angle/zoom utilisés sur le
modèle).
- **JPEG** : format **« lossy »**, aplatit l'œuvre en un seul calque ; échange un peu de
  qualité visuelle contre une **taille de fichier réduite** — très répandu, très supporté.
- **PNG** : format **« lossless »**, aplatit mais **conserve la pleine qualité** d'image ;
  légèrement plus lourd que JPEG mais préserve la **transparence**. **Condition (Heads Up)** :
  désactiver le toggle **Show Environment** (Actions → 3D → Edit lighting & environment →
  Environment) pour exporter avec un **fond transparent**.
- **TIFF** : aplatit les calques en préservant **parfaitement** la qualité d'image ; fichiers
  **plus volumineux** ; utilisé depuis des décennies en impression, compatible avec la
  quasi-totalité des logiciels professionnels.

**Images** : `3d-painting/share/02-share.jpg`

#### Share Image — Animated GIF

**Technique** : Exporte le modèle 3D **avec éclairage/environnement** en **GIF animé**.
- **Résolution** : **Max Resolution** (meilleure qualité, fichier plus lourd) vs **Web
  Ready** (qualité moindre, fichier plus léger).
- **Boucle** : les GIF animés **bouclent par défaut**.
- **Dither** (toggle) : le mode Web Ready **limite la palette de couleurs**, pouvant créer du
  **banding** visible — activer Dither pour l'atténuer.
- **Per frame color palette** (toggle) : applique une **palette limitée propre à chaque
  frame** plutôt qu'une palette globale sur toute la vidéo — améliore la qualité d'image mais
  **augmente la taille du fichier final**.
- **Animated rotate / Animated swing** : 2 boutons — l'objet **tourne en continu** vs **oscille**.
- **Animation duration** : slider, **0 = le plus court/rapide**, **5 = le plus long/lent**.
- **Zoom distance** : slider, **0 %** = objet reste proche/même taille tout le cycle ; **100 %**
  = dézoom maximal, effet de « rebond » dans le lointain avant de revenir.
- **Ease** : slider, **0 % = animation linéaire/mécanique** ; **100 % = accélère/ralentit**
  à certains points = sensation de **momentum naturel**. Combo recommandé pour observer l'effet
  isolément : Zoom distance à 0 % **et** Ease à 0 % (mouvement uniforme, sans momentum) vs
  Ease à 100 % (accélérations/ralentissements perceptibles).
- **Transparent background** (sous-toggle de Show environment) : tap pour retirer le fond.
- **Alpha threshold** (actif seulement si Transparent background est activé) : slider, monter
  à **100 %** pour maximiser le seuil et **réduire les artefacts** de bord sur l'animation.

**Images** : `3d-painting/share/03-share.jpg`

#### Share Image — Animated PNG

**Technique** : Mêmes réglages exacts que l'Animated GIF (Résolution Max/Web Ready,
rotate/swing, duration, zoom distance, ease, transparent background, alpha threshold), sans
les options Dither/Per frame color palette propres au GIF. **Astuce** : PNG animé = idéal
pour des animations avec **éléments transparents**.

#### Share Image — Animated MP4

**Technique** : Fonctionnalités similaires aux GIF/PNG animés, mais :
- **Résolution** : **720p, 1080p, 4K** ou **Square** (Square exporte précisément en
  **1080×1080p**). Résolution plus haute = meilleure qualité + fichier plus lourd. **Astuce** :
  Square est idéal pour les réseaux sociaux.
- **Encodage JPEG par frame** → **pas de fond transparent possible** (contrainte technique du
  format). Taille de fichier généralement **plus petite** que GIF/PNG animés.
- Mêmes réglages rotate/swing, duration, zoom distance, ease, transparent background (sans
  alpha threshold documenté ici, contrairement au GIF).

**Images** : `3d-painting/share/04-share.jpg`

#### Share Image — Animated HEVC

**Technique** : Fonctionnalité similaire au MP4 animé, **différence clé : les HEVC peuvent
avoir un fond transparent** (contrairement au MP4). Taille de fichier généralement plus
petite que GIF/PNG animés. Mêmes réglages : résolution 720p/1080p/4K/Square, rotate/swing,
duration, zoom distance, ease, transparent background **+ alpha threshold** (comme le GIF,
slide à 100 % pour réduire les artefacts de bord).

#### Share Textures

**Technique** : Exporte les **Texture Sets** du modèle 3D en **PNG séparés par Material**.
Accès : **Actions → Share → Share Textures → PNG**. Chaque texture du fichier 3D s'exporte
sous le nom du Texture Set, incluant : **Ambient Occlusion, Color, Metallic, Normal,
Roughness** (5 canaux — noter que 2 d'entre eux, Ambient Occlusion et Normal, ne sont
**visibles/éditables nulle part ailleurs** dans l'UI, cf. page *Layers*). Taille/résolution
des PNG = **celles d'origine** du modèle 3D importé. **Cas d'usage cité** : exporter vers
d'autres applications 3D pour poursuivre le travail.

#### Destinations

**Technique** : Une fois le format choisi, le **système de partage iOS** se déclenche
automatiquement — **Copy, Save to Photos, Assign to Contact, Print, Save to Files**, et tout
service tiers lié au système iOS (AirDrop, Messages, Mail, Notes, etc., variable selon les
apps installées sur l'iPad).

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

### 3D Painting : hors périmètre direct, mais 3 idées transposables

La 3D Painting suppose un moteur de mesh/texture completement différent du nôtre (moteur 2D
vectoriel à chunks). Elle reste **hors périmètre** pour l'essentiel (UV maps, meshes,
Texture Sets, AR). Trois éléments restent néanmoins instructifs, indépendamment du support 3D :
1. **Materials par calque** (Color/Roughness/Metallics comme 3 sous-canaux d'un même calque,
   chacun avec ses propres Layer Options réduites) — un précédent UX pour une éventuelle
   segmentation de canaux dans nos futurs calques (ex. canal alpha dédié).
2. **Lighting Studio** (jusqu'à 4 lumières Hue/Saturation/Intensity + 10 environnements
   préréglés + Exposure 0-500 %) — modèle de panneau réutilisable si un futur mode « rendu »
   ou aperçu stylé était envisagé.
3. **Reference companion** (panneau flottant déplaçable/redimensionnable, 3 vues 2D/3D/Image)
   — pattern UI générique de fenêtre de référence flottante, applicable à un futur mode
   d'import d'image de référence en 2D.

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
