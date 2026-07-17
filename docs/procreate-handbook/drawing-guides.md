# Procreate Handbook — Section GUIDES DE DESSIN ET ASSISTANCE (Drawing Guides and Assistance)

Analyse exhaustive pour préparer le clone web « Encre Infinie ».
Source : https://help.procreate.com/procreate/handbook/guides/

**Redirection constatée** : l'URL supposée `/handbook/drawing-guides` (et `/drawing-guides-and-assistance`) renvoie **HTTP 404**. Le slug réel de la section est **`/handbook/guides`**.

Légende : **[DIRECT]** · **[ADAPTÉ]** · **[DIFFICILE]**

---

## 1. Vue d'ensemble (Overview)

- **URL** : https://help.procreate.com/procreate/handbook/guides
- **Résumé** : Outils d'assistance pour fluidifier le dessin : grilles, isométrie, perspective (points de fuite), symétrie, Drawing Assist (cale les traits sur le guide) et QuickShape (convertit les tracés en formes parfaites).
- **Sous-sections & URLs exactes** :
  - Overview : `/guides`
  - Create : `/guides/guide-create`
  - 2D Grid : `/guides/guides-2D`
  - Isometric Guide : `/guides/guides-isometric`
  - Perspective Guide : `/guides/guides-perspective`
  - Symmetry Guide : `/guides/guides-symmetry`
  - Drawing Assist : `/guides/guides-drawing-assist`
  - QuickShape : `/guides/quickshape`
- **Pour Encre Infinie** : **[DIRECT/ADAPTÉ]** Les guides sont des overlays géométriques + un système de « snapping » des traits. Parfaitement adaptés à un moteur vectoriel (projeter chaque point d'entrée sur la géométrie du guide). QuickShape est déjà en place dans Encre Infinie.

---

## 2. Créer / Activer un guide (Create)

- **URL** : https://help.procreate.com/procreate/handbook/guides/guide-create
- **Résumé** : Activation et écran d'édition des guides.

### Activation (2 voies)
1. **Actions** (icône clé à molette, haut gauche) → Canvas → toggle **Drawing Guide**.
2. **Layers Panel** → calque Primary → Layer Options → **Drawing Assist**.

### Écran des guides
- Via Actions → Canvas → **Edit Drawing Guide** : l'interface zoome pour montrer tout l'artwork et l'effet du guide en contexte.

### Contrôles communs
- **Color Selector** : couleur des lignes de guide (barre de teinte en haut).
- **Opacity Slider** : intensité de visibilité (invisible → opaque).
- **Thickness Slider** : épaisseur des lignes.
- **Grid Size** : taille de grille (numérique ou curseur) pour 2D/Isométrique.
- **Drawing Assist Toggle** : cale automatiquement les traits sur les directions du guide.
- **Mode Selection** : boutons sous l'artwork pour choisir le type de guide.

### Quatre types de guide
1. **2D Grid** : grille carrée pour formes plates.
2. **Isometric** : grille triangulaire pour formes 3D sans raccourci (foreshortening).
3. **Perspective** : guide en étoile avec points de fuite (1, 2 ou 3 points).
4. **Symmetry** : miroir horizontal, vertical, quadrant ou radial.

### Comportement par défaut
- Première utilisation : **2D Grid**. Procreate mémorise les réglages par canevas.
- Validation via **Done**, annulation via **Cancel**.

### Images
- Écran Edit Drawing Guide zoomé avec barre de teinte, sliders, 4 boutons de mode.

### Pour Encre Infinie
- **[DIRECT]** Toggle global du guide + écran d'édition avec couleur/opacité/épaisseur/taille : overlay SVG/Canvas par-dessus le canevas de dessin, réglages simples.
- **[ADAPTÉ]** « Drawing Assist » = snapping ; voir §7.

---

## 3. Grille 2D (2D Grid)

- **URL** : https://help.procreate.com/procreate/handbook/guides/guides-2D
- **Résumé** : Grille carrée pour proportions et formes 2D.
- **Accès** : Actions → Canvas → Edit Drawing Guide → bouton **2D Grid** (bas).

### Position & rotation
- **Nœud bleu** : repositionne toute la grille.
- **Nœud vert** : fait pivoter les lignes.
- Fonction **Reset** : position par défaut.

### Apparence
- **Color** (barre de teinte), **Opacity** (invisible → opaque), **Thickness** (invisible → marqué), **Grid Size** (échelle/espacement des carrés).
- **Drawing Assist** : cale les traits sur la direction des lignes.
- **Cancel / Done**.

### Images
- Overlay de grille 2D sur l'artwork.

### Pour Encre Infinie
- **[DIRECT]** Grille carrée paramétrable (taille, rotation, position) = rendu procédural trivial. Le snapping oriente les traits horizontal/vertical/selon rotation.

---

## 4. Guide isométrique (Isometric)

- **URL** : https://help.procreate.com/procreate/handbook/guides/guides-isometric
- **Résumé** : Perspective 3D sans raccourci, idéal pour l'ingénierie/l'architecture/le technique. Grille triangulaire (lignes fines).
- **Accès** : Actions → Canvas → Edit Drawing Guide → bouton **Isometric**.

### Contrôles
- **Nœud bleu** (position), **nœud vert** (rotation), **Reset**.
- **Color**, **Opacity**, **Thickness**, **Grid Size**.
- **Drawing Assist** : cale les traits sur les angles isométriques.
- **Cancel / Done**.

### Images
- Overlay de grille isométrique (placeholder mentionné, sans détail).

### Pour Encre Infinie
- **[DIRECT]** Grille isométrique = 3 familles de lignes (typiquement 0°/±30° ou 120°). Snapping vers l'axe iso le plus proche. Très aligné avec un moteur vectoriel.

---

## 5. Guide de perspective (Perspective)

- **URL** : https://help.procreate.com/procreate/handbook/guides/guides-perspective
- **Résumé** : Points de fuite ajustables pour la profondeur.
- **Accès** : Actions → Canvas → Edit Drawing Guide → bouton **Perspective**.

### Points de fuite (vanishing points)
- **Maximum : 3 points** → perspective 1, 2 ou 3 points.
- **Ajouter** : taper n'importe où sur l'écran = créer un point de fuite ; glisser les nœuds pour ajuster.
- **Supprimer** : sélectionner un point → Delete.

### Types de perspective
- **1 point** : toutes les surfaces face au spectateur gardent leur vraie forme (sans distorsion) ; les lignes convergent vers un point.
- **2 points** : seules les verticales restent parallèles ; toutes les horizontales convergent vers l'un des deux points sur la ligne d'horizon (plus réaliste).
- **3 points** : toutes les lignes fuient vers l'un des trois points ; profondeur maximale, proche de la vision humaine.

### Réglages
- **Position/Rotation** : glisser les nœuds bleus et la ligne d'horizon.
- **Color** (barre de teinte), **Thickness**, **Opacity**.
- **Assisted Drawing** : cale les traits sur les lignes du guide.
- **Done / Cancel**.

### Images
- Guide en étoile avec points de fuite et ligne d'horizon.

### Pour Encre Infinie
- **[ADAPTÉ]** Points de fuite = points 2D ; le snapping projette chaque trait vers le point de fuite le plus pertinent (aligner la direction du trait sur la droite point-de-départ → point de fuite). Nécessite un calcul de « quelle famille de lignes » un trait vise. Feature à forte valeur, moyennement coûteuse.

---

## 6. Guide de symétrie (Symmetry)

- **URL** : https://help.procreate.com/procreate/handbook/guides/guides-symmetry
- **Résumé** : Miroir de l'artwork sur plusieurs plans.
- **Accès** : Actions → Canvas → Edit Drawing Guide → bouton **Symmetry**.

### Quatre modes
- **Vertical** : ligne centrale verticale, miroir gauche/droite en temps réel. Rotation possible (miroir en biais).
- **Horizontal** : ligne centrale horizontale, miroir haut/bas. Rotation possible.
- **Quadrant** : lignes horizontale + verticale, reproduction dans les 4 quadrants simultanément.
- **Radial** : **8 segments** (lignes horizontale, verticale, diagonales) ; un trait se reproduit dans tous les segments en temps réel.

### Miroir vs. rotationnel
- Défaut = **Mirror Symmetry** : reflète (et retourne) les traits par-dessus la ligne.
- Toggle **Rotational Symmetry** : traits reflétés ET pivotés (retournement horizontal + vertical simultané).

### Réglages
- **Nœuds bleus** (position), **nœuds verts** (rotation), **Reset**.
- **Color** (barre de teinte), **Opacity** (invisible → opaque), **Thickness** (invisible → marqué).
- **Drawing Assist** : **activé par défaut** pour la symétrie.
- **Done / Cancel**.

### Images
- Overlays des lignes de symétrie (verticale/horizontale/quadrant/radiale).

### Pour Encre Infinie
- **[DIRECT]** La symétrie est la plus facile à cloner sur un moteur vectoriel : pour chaque trait dessiné, générer ses copies miroir/rotées (réflexions + rotations autour du centre du guide) et les rendre en même temps. Excellent rapport valeur/effort. Radial = 8 copies ; quadrant = 4 ; V/H = 2. Rotational = combiner réflexion + rotation.

---

## 7. Drawing Assist (assistance au dessin)

- **URL** : https://help.procreate.com/procreate/handbook/guides/guides-drawing-assist
- **Résumé** : Cale les traits sur le guide actif, telle une « règle invisible », en gardant un flux naturel.

### Activation
- **Écran des guides** : toggle **Assisted Drawing** (s'applique au calque Primary). Pour la symétrie, activé automatiquement.
- **Layer Options** : calque Primary → **Drawing Assist** (réactive le dernier guide utilisé et ses réglages).

### Indicateur visuel
- Tag **« Assisted »** sur les calques concernés dans le panneau Layers.

### Comportement des traits
- Les traits **snappent** sur le guide mais peuvent être dessinés n'importe où (guidage optionnel, non contraignant).

### Dessiner sans assist
- Désactiver le toggle dans Layer Options, ou dessiner sur des calques standards au-dessus/en dessous.

### Réglages avancés
- **Actions → Prefs → Gesture Controls → Assisted Drawing** (touch et stylet).

### Images
- Tag « Assisted » sur un calque.

### Pour Encre Infinie
- **[ADAPTÉ]** Drawing Assist = **flag par calque** qui active le snapping du guide courant. Pour chaque point entrant, projeter sur la géométrie du guide (grille/iso/perspective) ou générer les répliques (symétrie). L'indicateur « Assisted » par calque = simple badge UI.

---

## 8. QuickShape (formes rapides) — déjà en place dans Encre Infinie

- **URL** : https://help.procreate.com/procreate/handbook/guides/quickshape
- **Résumé** : Convertit un tracé main levée en forme géométrique parfaite.

### Déclenchement
- Dessiner une ligne/forme et **garder le doigt/stylet appuyé** sur le canevas → QuickShape s'active et affine le trait.

### Formes supportées
- Lignes, arcs, poly-lignes, ellipses, triangles, quadrilatères.

### Perfectionner
- **Symétrie** : maintenir le premier trait + poser un **second doigt** → formes parfaites (rectangle → carré, ovale → cercle, triangle → équilatéral).
- **Rotation & échelle** : sans relâcher, glisser pour ajuster taille et rotation.
- **Rotation magnétique** : second doigt pendant le glissement → rotation par incréments de **15°**.

### Mode édition
- Après relâchement, un bouton **« Edit Shape »** apparaît dans la barre de notification (haut du canevas). Le taper = mode Edit Shape : nœuds de transformation ; glisser un nœud = ajuster une portion ; glisser entre nœuds = échelle uniforme ; taper ailleurs = sortir.

### Personnalisation
- **Actions → Prefs → Gesture Controls → QuickShape**.

### Images
- Formes avant/après, nœuds d'édition.

### Pour Encre Infinie
- **[DIRECT]** Déjà implémenté (QuickShape dans le moteur). À aligner : déclenchement par maintien, contrainte par second doigt (carré/cercle/équilatéral), rotation par pas de 15°, mode Edit Shape avec nœuds. Vérifier la parité fonctionnelle avec cette liste.

---

## Top 10 à retenir pour le clone

1. **Slug réel = `/handbook/guides`** (les variantes `/drawing-guides` renvoient 404) — à noter pour toute future ré-extraction.
2. **Écran d'édition de guide commun** : couleur (barre de teinte), opacité (invisible→opaque), épaisseur, taille de grille, toggle Drawing Assist, 4 boutons de mode. Un seul composant réglable pour tous les types.
3. **Symétrie = meilleur rapport valeur/effort** sur moteur vectoriel : générer les répliques miroir/rotées de chaque trait en temps réel (V=2, H=2, Quadrant=4, Radial=8 copies).
4. **Nœud bleu (position) + nœud vert (rotation) + Reset** = interaction commune de placement des guides.
5. **Drawing Assist = flag par calque** activant le snapping du guide courant + badge « Assisted » dans le panneau Layers.
6. **Grille 2D et isométrique** = rendu procédural de familles de lignes ; snapping vers l'axe le plus proche.
7. **Perspective jusqu'à 3 points de fuite** (1/2/3 points) : taper pour créer un point, glisser pour ajuster, sélectionner+Delete pour retirer ; snapping vers le point de fuite pertinent (plus coûteux à calculer).
8. **QuickShape** déjà présent : garantir la parité (maintien pour déclencher, second doigt pour contraindre, rotation par pas de 15°, mode Edit Shape à nœuds).
9. **Rotational Symmetry** (réflexion + rotation combinées) en plus du miroir simple : un toggle supplémentaire.
10. **Mémorisation des réglages de guide par canevas** + activation double voie (Actions>Canvas et Layer Options) : cohérence d'état à reproduire.
