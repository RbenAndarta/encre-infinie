# Procreate Handbook — Selections

> Section « Selections » : isoler une partie de l'image pour la repeindre, l'éditer, la transformer avec précision.
> Sidebar : Overview, Interface and Gestures, Automatic, Freehand, Rectangle and Ellipse, Advanced, Settings.
> **Note redirection/URL** : « Rectangle and Ellipse » → slug `selections/selections-shape`. « Interface and Gestures » → `selections/selections-interface`.

---

## 1. Overview

- **URL** : https://help.procreate.com/procreate/handbook/selections
### Résumé
Les sélections permettent d'« ajuster n'importe quelle partie de l'image avec le contrôle fin nécessaire ». Six thèmes : Interface & gestes, Automatic (sélection instantanée en un toucher), Freehand (dessin libre + polygonal), Rectangle/Ellipse (géométrique), Advanced (workflows complexes), Settings (visibilité/transparence du masque).

---

## 2. Interface and Gestures

- **URL** : https://help.procreate.com/procreate/handbook/selections/selections-interface
### Résumé
La barre de sélection propose **4 modes** et une série de **boutons d'action**. Retour visuel par pointillés animés (sélection en cours) puis hachures diagonales animées (sélection validée).

### Inventaire exhaustif
**4 modes de sélection :**
- **Automatic** : sélectionne toute une zone d'un tap ; seuil ajustable en glissant.
- **Freehand** : traits libres à main levée ou sélection polygonale par taps ; combinables.
- **Rectangle** : sélection rectangulaire par glissé.
- **Ellipse** : sélection elliptique par glissé.

**Boutons d'action :**
- **Add** : étend la sélection ; en Freehand, un second tap ferme une boucle incomplète.
- **Remove** : soustrait des zones (mêmes outils qu'Add).
- **Invert** : inverse intérieur/extérieur ; basculable.
- **Copy & Paste** : duplique le contenu sélectionné sur un nouveau calque « From selection ».
- **Feather** : adoucit les bords, de **0% (net)** vers des % plus élevés (diffus).
- **Save & Load** : stocke/recharge des sélections fréquentes via menu popup.
- **Color Fill** : remplit automatiquement la sélection avec la couleur active ; on/off.
- **Clear** : supprime la sélection active (annulable par tap 2 doigts).

**Retour visuel :**
- Sélection en cours : **ligne pointillée en mouvement**.
- Sélection validée : **hachures diagonales semi-transparentes animées** autour des zones protégées (marching ants).

**Gestes :** tap 2 doigts = undo pendant le tracé ; tap 3 doigts = redo ; taper un autre outil = valide la sélection.

### Images / illustrations
Barre d'outils de sélection avec 4 modes + boutons d'action ; visuel pointillés vs hachures diagonales.

---

## 3. Automatic

- **URL** : https://help.procreate.com/procreate/handbook/selections/selections-automatic
### Résumé
Sélection type « baguette magique » : identifie des régions contiguës par similarité de couleur, avec **seuil ajustable**.

### Inventaire exhaustif
- **Créer** : bouton Selection → Automatic → taper des zones du canvas. La zone sélectionnée s'affiche en **couleurs inversées** (ex. une zone bleue apparaît jaune).
- **Selection Threshold (seuil)** : après un premier tap, **tap-and-hold** pour invoquer le seuil ; glisser à **gauche = réduit** la zone, **droite = étend** (la sélection « déborde » vers les zones voisines de couleur proche).
- **Sélections composites** : continuer à taper d'autres zones pour les ajouter ; on peut basculer vers Freehand/Rectangle/Ellipse pour ajouter des formes différentes à la même sélection.
- **Finaliser** : taper un autre outil applique (hachures diagonales animées autour du non-sélectionné) → Paint/Smudge/Erase/Transform possibles. Retaper le bouton Selection annule.

### Images / illustrations
Zone sélectionnée en couleur inversée ; glisser pour ajuster le seuil.

---

## 4. Freehand

- **URL** : https://help.procreate.com/procreate/handbook/selections/selections-freehand
### Résumé
Sélections à main levée (organiques) et/ou polygonales (nœuds par tap), combinables dans une même sélection.

### Inventaire exhaustif
- **Dessin libre** : glisser doigt/Apple Pencil ; on peut **lever et reposer** pour continuer le tracé sans casser le chemin. Zoom/pan/rotation restent possibles.
- **Polygonal** : taper des points ; chaque tap crée un **nœud** relié au précédent par une ligne droite en pointillés (formes angulaires/géométriques).
- **Approche combinée** : mixer les deux techniques dans une même sélection.
- **Fermer/valider** (3 options) :
  1. Taper le **point de départ** (cercle gris) pour fermer la boucle.
  2. Boutons **Add/Remove** pour appliquer en restant en mode sélection.
  3. Basculer vers un autre outil (peinture, estompe, gomme…) pour valider.
- Une fois validé : hachures diagonales semi-transparentes ; prêt à peindre/transformer/ajuster.
- **Annuler** : retaper le bouton Selection quitte sans valider.

### Images / illustrations
Tracé libre + nœuds polygonaux avec lignes pointillées ; cercle gris du point de départ.

---

## 5. Rectangle and Ellipse

- **URL** : https://help.procreate.com/procreate/handbook/selections/selections-shape
### Résumé
Sélections géométriques simples (rectangle/ellipse) combinables entre elles et avec le Freehand.

### Inventaire exhaustif
- **Créer** : barre Selection → choisir la forme → « touch and drag » la forme sur le contenu à sélectionner.
- **Formes multiples** : combiner plusieurs ellipses, rectangles ou les deux ; bouton **Add** pour les unir en une seule sélection.
- **Approches mixtes** : commencer par une ellipse puis ajouter du Freehand.
- **Navigation** : zoom/pan/rotation restent disponibles pendant la sélection.
- **Valider/éditer** : taper Add/Remove (reste en mode sélection) ou un autre outil (valide) → hachures diagonales animées → contenu peignable/estompable/gommable/pipettable/transformable.

### Images / illustrations
Glisser une ellipse/rectangle ; combinaison de plusieurs formes.

---

## 6. Advanced

- **URL** : https://help.procreate.com/procreate/handbook/selections/selections-advanced
### Résumé
Recharger la sélection précédente, sauvegarder/charger des sélections, et sélectionner tout le contenu d'un calque.

### Inventaire exhaustif
- **Reload Previous Selection** : **tap-and-hold sur le bouton Selection** → notification « Mask Reloaded » → repasse en mode sélection pour modifications.
- **Save and Load** :
  - **Save** : Save & Load → bouton **+** → la sélection apparaît comme « Selection # » avec vignette.
  - **Load** : Save & Load → taper une sélection sauvegardée pour la recharger.
- **Select Layer Contents** : dans le panneau Calques, taper un calque → Layer Options → **Select** (raccourci : **tap-and-hold à deux doigts** sur le calque). Sélectionne tous les pixels peints du calque, **respecte la transparence existante**, invoque le mode sélection ; non-sélectionné marqué de lignes diagonales animées.
- Actions disponibles : peindre, transformer, copier, feather, clear dans la zone.
- *Note* : cette page ne détaille pas les valeurs de sliders (feather) ni les modes Add/Remove/Invert (voir Interface & Settings).

### Images / illustrations
Notification « Mask Reloaded » ; menu Save & Load avec vignettes ; sélection du contenu d'un calque.

---

## 7. Settings

- **URL** : https://help.procreate.com/procreate/handbook/selections/selections-settings
### Résumé
Un seul réglage documenté : la **visibilité du masque de sélection** (translucidité des hachures).

### Inventaire exhaustif
- **Selection Mask Visibility** : dans **Actions → Prefs**, slider situé « à mi-hauteur du menu » ; rend le motif de masque **plus ou moins translucide** ; prévisualiser en gardant une sélection active pendant l'ajustement.
- Limitation : aucun autre réglage (pas de toggle color fill ni valeur de feather ici).

### Images / illustrations
Image JPEG (base64) montrant le chemin de navigation dans le menu ; icône « Left-Point » (main qui pointe).

---

## Notes UI / thème (Selections)
- Barre d'outils dédiée en bas d'écran : 4 modes à gauche, boutons d'action à droite.
- Deux états visuels distincts : **pointillés animés** (édition) vs **hachures diagonales animées** (validé) — signalétique claire du « avant/après validation ».
- Couleurs inversées pour la prévisualisation Automatic (contraste maximal).
- Gestes cohérents (undo/redo 2/3 doigts, tap-hold pour options).

---

## Pour Encre Infinie

> Rappel : Selections et Transform **enrichiront directement notre lasso** existant.

| Fonctionnalité | Adaptabilité web | Intérêt |
|---|---|---|
| Modes Freehand + polygonal (nœuds) | **Direct** — notre lasso existe déjà ; ajouter le mode polygonal par taps | Élevé |
| Rectangle / Ellipse | **Direct** — géométrie simple, contrainte carré/cercle | Élevé |
| Automatic (baguette magique, seuil) | **Difficile** — flood-fill par similarité suppose du raster ; sur du vectoriel il faut une logique « hit-test par forme » ou rasterisation temporaire | Moyen |
| Add / Remove / Invert (opérations booléennes) | **Adapté** — booléens de chemins (ex. via Paper.js / clipper) | Élevé |
| Feather (0%→n) | **Adapté** — flou du masque ; trivial en raster, à approximer en vectoriel | Moyen |
| Copy & Paste → nouveau calque « From selection » | **Direct** | Élevé |
| Color Fill de la sélection | **Direct** | Élevé |
| Save & Load de sélections (vignettes) | **Adapté** — stocker les chemins de masque | Moyen |
| Reload Previous Selection (tap-hold) | **Direct** — garder la dernière sélection en mémoire | Moyen |
| Select Layer Contents (respecte transparence) | **Adapté** — sélectionner l'union des formes d'un calque | Moyen-élevé |
| Selection Mask Visibility (slider) | **Direct** — opacité du overlay de masque | Faible-moyen |
| Retour visuel pointillés / hachures animées | **Direct** — `stroke-dasharray` animé en SVG/Canvas | Élevé (polish) |

**Synthèse** : la majorité du système de sélection est **directement transposable** à notre lasso, surtout les **opérations booléennes** (Add/Remove/Invert) et les modes rectangle/ellipse/polygonal. Le point dur est **Automatic** (baguette magique) qui présuppose un raster ; envisager une rastérisation temporaire du calque pour le flood-fill. Le double état visuel (pointillés vs hachures) est un « polish » facile et payant.

---

## Top 10 à retenir pour le clone
1. **4 modes de sélection** dans une même barre : Freehand, Polygonal (taps), Rectangle, Ellipse — étend notre lasso.
2. **Opérations booléennes** Add / Remove / Invert sur les sélections (chemins) — cœur de la puissance.
3. **Double signalétique visuelle** : pointillés animés (en cours) → hachures diagonales animées (validé).
4. **Freehand « lever/reposer »** sans casser le chemin, et fermeture par tap sur le cercle gris de départ.
5. **Feather** pour adoucir les bords (0% net → diffus).
6. **Copy & Paste** crée un nouveau calque « From selection » — pattern d'édition non-destructive.
7. **Color Fill** de la sélection avec la couleur active (toggle).
8. **Save & Load** de sélections réutilisables (vignettes) + **Reload Previous** par tap-and-hold sur le bouton.
9. **Select Layer Contents** : sélectionner tout le contenu peint d'un calque en respectant la transparence.
10. **Automatic (baguette magique) avec seuil ajustable par glissé** et aperçu en couleurs inversées — à prévoir via rastérisation temporaire.
