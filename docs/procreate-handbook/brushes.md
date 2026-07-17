# Procreate Handbook — Section BROSSES (Brushes)

Analyse exhaustive pour préparer le clone web « Encre Infinie » (moteur WebGL vectoriel par rubans).
Source : https://help.procreate.com/procreate/handbook/brushes/

Légende adaptabilité web : **[DIRECT]** faisable tel quel · **[ADAPTÉ]** faisable avec compromis · **[DIFFICILE]** coûteux / hors périmètre vectoriel.

---

## 1. Vue d'ensemble (Overview)

- **URL** : https://help.procreate.com/procreate/handbook/brushes
- **Résumé** : Page d'entrée de la section. Procreate revendique « des centaines de brosses polyvalentes » couvrant tous les médiums (croquis, encrage, peinture, estompe, gommage). Elle présente 6 sous-domaines : Paint/Smudge/Erase, Brush Libraries, Brush Studio (14 attributs ajustables), Dual Brush, Import & Share.
- **Inventaire des liens (URLs exactes)** :
  - Overview : `/brushes`
  - Paint, Smudge, and Erase : `/brushes/paint-smudge-erase`
  - Brush Libraries : `/brushes/brush-library`
  - Brush Studio : `/brushes/brush-studio`
  - Brush Studio Settings : `/brushes/brush-studio-settings`
  - Dual Brush : `/brushes/dual-brush`
  - Import and Share : `/brushes/brushes-share`
- **Pour Encre Infinie** : cadre de référence. La notion de « 14 attributs ajustables » est le cœur du Brush Studio (voir §5, prioritaire).

---

## 2. Peindre, Estomper, Gommer (Paint, Smudge, Erase)

- **URL** : https://help.procreate.com/procreate/handbook/brushes/paint-smudge-erase
- **Résumé** : Les 3 outils fondamentaux, accessibles via des icônes en haut à droite. Ils **partagent la même bibliothèque de brosses**.

### Outil Peinture (Paint)
- Ajoute du pigment ; fonctionne avec n'importe quelle brosse de la bibliothèque.
- Réagit à l'Apple Pencil : **pression, inclinaison (tilt), azimut, barrel roll** (modèles Pro).
- L'effet du trait varie selon la **vitesse** du geste.
- Réglages via la **barre latérale gauche** : curseur du haut = taille, curseur du bas = opacité.
- Usage : taper l'icône Paint → choisir une brosse → taper/glisser.

### Outil Estompe (Smudge)
- Mélange, lisse et fond les couleurs en déplaçant le pigment.
- **Opacité élevée** : effet peinture humide, lignes de traînée visibles, mélange rapide.
- **Opacité basse** : fondu doux, dégradés, transitions ombre/lumière.
- Partage la bibliothèque ; effets uniques selon la brosse.

### Outil Gomme (Erase)
- Retire du pigment, crée de la transparence, adoucit.
- Utilise la **même brosse que la peinture** pour un style cohérent.
- Curseur d'opacité = réduit la quantité effacée (permet fondu/éclaircissement).

### Mémoire de taille de brosse (Brush Size Memory) — important
- Stocke jusqu'à **4 réglages favoris de taille/opacité par brosse**, valables pour les 3 outils.
- Fenêtre de prévisualisation avec symbole **+** : taper + pour enregistrer un repère sur le curseur.
- Taper le repère (ou glisser à proximité) = restaure ; retaper (symbole **-**) = supprime.
- Réglages **individuels par brosse**.

### Intégration Apple Pencil
- Pression et inclinaison modifient : noirceur, épaisseur, opacité, dispersion (scatter), variation de couleur.
- Apple Pencil Pro : **barrel roll** (rotation du stylet pendant le trait) imite le dessin naturel.

### Éléments d'UI
- Icônes Paint/Smudge/Erase (en haut à droite).
- Curseurs taille + opacité (barre latérale gauche).
- Panneau Brushes (taper deux fois l'outil sélectionné).
- Fenêtre de prévisualisation avec contrôles d'ajustement.

### Images mentionnées
- Illustrations de traits en peinture humide (traînées), fondu doux, gomme partielle. Icônes de gestes (pointeur 1 doigt).

### Pour Encre Infinie
- **[DIRECT]** Trois outils partageant une bibliothèque : Encre Infinie a déjà brosses/gomme. Ajouter un outil **Smudge** est jouable (déplacement de pigment) mais sur moteur vectoriel par rubans, l'estompe pixel est **[DIFFICILE]** — envisager une estompe « post-rasterisation » ou un flou local.
- **[DIRECT]** Mémoire de 4 réglages taille/opacité par brosse : simple à stocker côté client.
- **[ADAPTÉ]** Pression/tilt via Pointer Events (`pressure`, `tiltX/Y`) sur navigateurs compatibles (Apple Pencil sur iPad Safari expose la pression). Barrel roll/azimut = **[DIFFICILE]** (peu exposé sur web).

---

## 3. Bibliothèques de brosses (Brush Libraries)

- **URL** : https://help.procreate.com/procreate/handbook/brushes/brush-library
- **Résumé** : Système d'organisation des brosses en bibliothèques → sets → brosses individuelles.

### Interface
- Trois zones : panneau des **sets** (gauche), panneau des **brosses actives** (droite), contrôles de création/import (haut droite).
- Accès : taper Paint/Smudge/Erase **deux fois**.
- Accès aux bibliothèques : **pincer vers l'intérieur** sur la vue des brosses, ou taper le titre de la bibliothèque → « Back to libraries ». La sélection s'applique à Paint, Smudge, Erase **et Pencil (Filters dans Adjustments)**.

### Organisation système de fichiers
- Brosses stockées dans l'app **Files** : `On My iPad → Procreate → Brushes` ou `iCloud Drive → Procreate Brushes`.
- Dossiers = bibliothèques ; sous-dossiers = sets ; fichiers = brosses (format **.brush**). Les changements dans Files se reflètent immédiatement.

### Catégories de sets (36 au total)
- **Bibliothèque Procreate (18 sets)** : Pencils, Pens, Inks, Markers, Pastels, Oils, Paints, Gouache, Watercolors, Charcoals, Basics, Lettering, Comics, Design, Grunge, Street Art, Digital, Creative.
- **Bibliothèque Classic (18 sets)** : Sketching, Drawing, Inking, Painting, Artistic, Calligraphy, Airbrushing, Textures, Abstract, Charcoals, Elements, Spraypaints, Materials, Vintage, Luminance, Industrial, Organic, Water.

### Recent & Pinned
- Set **Recent** : max **8 brosses récemment utilisées** (auto).
- Swipe gauche → **Pin** (symbole épingle) : entrée permanente. Options swipe : Find, Pin, Unpin, Clear.

### Recherche de brosses
- Swipe vers le bas depuis le haut de la bibliothèque = recherche.
- Résultats : brosses de la bibliothèque courante + autres bibliothèques + sets. Tap-hold sur un résultat : copier vers bibliothèque active, aller au set d'origine, partager.

### Créer / Importer
- Bouton haut droite :
  - **Create new brush** : ouvre le Brush Studio.
  - **Create new set** : set vide (nom via clavier iPadOS).
  - **Import from Files** : fichiers **.brush, .brushset, .brushlibrary**.

### Opérations d'organisation
- **Renommer** : tap-hold brosse → Rename ; tap-hold set (2×) → Rename. Synchronisé avec Files.
- **Dupliquer** : swipe gauche brosse → Duplicate ; tap-hold set (2×) → Duplicate. Un numéro est ajouté (unicité fichier).
- **Personnaliser l'icône (sets)** : tap-hold set → « Customize icon » (options intégrées). Sinon 1er emoji du nom du set sert d'icône.
- **Glisser-déposer** : tap-hold jusqu'à ce que l'élément « se soulève » et se fane → déplacer → relâcher. Copie entre sets en survolant le titre du set. Empiler plusieurs éléments (compteur vert).
- **Déplacer entre bibliothèques** : tap-hold → pincer/revenir à la vue bibliothèques → taper la destination → survoler/déposer.

### Suppression
- Swipe gauche brosse → Delete ; tap-hold set (2×) → Delete. **Permanent** (retiré de Procreate ET Files). Dossier « Recently Deleted » de Files permet récupération.

### Partage
- Swipe gauche brosse → Share (**.brush**). Tap-hold set (2×) → Share (**.brushset**). Ou glisser depuis Procreate vers Files.

### Import
- Bouton → « Import from Files », ou taper un fichier .brush/.brushset/.brushlibrary dans Files.
- Brosse seule → set « Imported » en bas de bibliothèque. Set importé → en haut.

### Restrictions de nommage
- Caractères interdits (OS) : `< > : " / \ | ? % *` et un point (.) en début de nom de fichier/dossier.

### Sync iCloud
- Connexion internet requise. Synchroniser avant de voyager en zone sans réseau.

### Reset Brush
- Brush Studio → taper la brosse 2× → « About this Brush » → « Reset Brush ».

### Pro Tips
- Procreate mémorise les réglages individuels de chaque brosse.
- Glisser à plusieurs doigts pour déplacer/copier plusieurs éléments.
- Emoji = identification visuelle rapide.
- Sauvegarder les brosses avant suppression.

### Images mentionnées
- Vue à trois panneaux (sets / brosses / contrôles), gestes de swipe et tap-hold, compteur vert d'empilement.

### Pour Encre Infinie
- **[DIRECT]** Hiérarchie bibliothèque → set → brosse : modèle de données simple (JSON/IndexedDB côté web).
- **[ADAPTÉ]** Import/export : sur web, remplacer .brush par un format JSON maison ; drag-and-drop de fichiers via l'API File. Format .brush réel = archive propriétaire, **[DIFFICILE]** à parser fidèlement.
- **[DIRECT]** Recent (8) + Pin, recherche, renommage, duplication : UX classique.

---

## 4. Brush Studio — architecture (PRIORITAIRE)

- **URL** : https://help.procreate.com/procreate/handbook/brushes/brush-studio
- **Résumé** : Éditeur de brosse. Créer une nouvelle brosse (Paint/Smudge/Erase → **+** → « create new brush ») ou éditer (taper brosse 1× puis retaper). Valider via **Done**, annuler via **Cancel**.

### Architecture d'interface (3 zones)
1. **Menu des attributs (panneau gauche)** : les **14 aspects** ajustables. Sélectionner un attribut met à jour le Drawing Pad en temps réel.
2. **Panneau de réglages (centre)** : curseurs, toggles, entrées numériques propres à l'attribut sélectionné.
3. **Drawing Pad (panneau droit)** : bloc-notes de test. Dessiner pour observer les changements en direct. Effacer via **scrub à 3 doigts** ou bouton.

### Saisie de valeurs numériques
- Tous les curseurs acceptent une saisie numérique. Taper la valeur numérique d'un curseur ouvre les **réglages avancés** (saisie précise ou scribble Apple Pencil).
- Certains réglages proposent **Pression / Inclinaison / Barrel roll** : on peut attacher indépendamment ces paramètres à un curseur donné.

### Panneau de réglages avancés (advanced brush settings)
Ouvert en tapant la valeur numérique d'un réglage. Jusqu'à 4 types de configuration :
- **Numeric Setting** : pavé numérique type calculatrice.
- **Pressure Curve** : toggle on/off (défaut off). Graphe 4×4, ligne diagonale bleue. Ajouter jusqu'à 4 points supplémentaires en glissant pour ajuster la courbe (réponse à la pression).
- **Tilt Setting** : toggle on/off (défaut off). Ligne coupant un quart de cercle (angle 0–90°). Glisser le point bleu ; inclinaison par défaut **9°**.
- **Barrel Roll Setting** : Apple Pencil Pro uniquement. Toggle « Relative to stroke » (défaut on) = position de forme constante ; off = contrôle de rotation initiale (prévisu via Hover). Second toggle d'activation du barrel roll (défaut off).

### Réglages du Drawing Pad
Icône carré-et-crayon (haut gauche du Drawing Pad) :
- Clear Drawing Pad.
- Reset all Brush Settings (brosse courante uniquement).
- Preview Size (taille du trait de prévisu).
- **8 pastilles de couleur** pour la couleur de prévisu.

### Les 14 attributs (détaillés en §5)
Shape · Grain · Stroke Path · Rendering · Wet Mix · Color Dynamics · Dynamics · Apple Pencil · Properties · Materials · Preview · About this Brush · (+ Stabilization, Taper). *(La page présente « 14 » ; la page Settings détaille toutes ces catégories.)*

### Architecture fondamentale d'une brosse
- Une brosse = un **Grain (texture)** contenu dans une **Shape (forme)**. Dessiner traîne le couple forme+texture le long d'un **chemin (path)**.
- **Tapers** : affinent le début/la fin du trait.
- **Rendering** : contrôle l'apparence glacée/fondue.
- **Wet Mix** : simule les médiums humides.
- **Color Dynamics** : effets de couleur (numérique uniquement) répondant au stylet.
- **Dynamics** : réponse à la vitesse + aléatoire.
- **Apple Pencil** : interaction pression/tilt.
- **Properties** : limites de comportement.

### Pro Tips
- Double-tap sur brosse sélectionnée = entrer dans le Studio.
- Si rien ne change : un réglage peut en **annuler un autre** ; ajuster les réglages voisins.
- Le Drawing Pad teste sans quitter le Studio.

### Images mentionnées
- Schéma des 3 zones (attributs / réglages / Drawing Pad), graphes de courbe de pression et d'inclinaison (nœuds bleus).

### Pour Encre Infinie
- **[ADAPTÉ]** Un éditeur de brosse à panneaux (attributs / sliders / preview live) est LE modèle à cloner. Le « Drawing Pad » temps réel se transpose parfaitement en `<canvas>` de preview.
- **[DIRECT]** Courbes de pression/tilt = éditeur de courbe de Bézier/points (SVG + drag), directement applicable au mapping pression→largeur de ruban.
- **[DIFFICILE]** L'exhaustivité des 14 attributs représente un chantier énorme ; prioriser Shape, Grain, Stroke Path (spacing), Taper, Apple Pencil (pression→taille/opacité), Rendering (blend).

---

## 5. Réglages du Brush Studio (Brush Studio Settings) — PRIORITÉ MAXIMALE

- **URL** : https://help.procreate.com/procreate/handbook/brushes/brush-studio-settings
- **Résumé** : Référence exhaustive de tous les réglages, par attribut.

### 5.1 Stroke Path (chemin du trait) — comment la forme se tamponne le long du chemin
- **Spacing** : fréquence des tampons. Élevé = trous visibles ; zéro = trait fluide continu.
- **Spacing Jitter** : aléa sur l'espacement (tampons irréguliers), réagit à la pression.
- **Jitter Lateral** : décalage perpendiculaire au trait.
- **Jitter Linear** : décalage dans la direction du trait (tampons débordant les limites).
- **Fall Off** : fondu d'opacité du trait de plein à invisible. Plage : off → max.

### 5.2 Stabilization (stabilisation) — lisser les tracés
- **StreamLine Amount** : lisse les tremblements (intensité réglable).
- **StreamLine Pressure** : prolonge l'application de la pression pour plus de douceur.
- **Stabilization Amount** : moyennes glissantes ; plus haut = plus lisse (dépend de la vitesse).
- **Motion Filtering Amount** : stabilisation avancée supprimant les extrémités de tremblement sans moyenner (indépendant de la vitesse).
- **Motion Filtering Expression** : restaure l'expressivité de traits trop lissés (efficacité baisse avec Motion Filtering élevé).

### 5.3 Taper (effilage) — épaisseur/opacité aux extrémités
- **Pressure Taper Slider** : représentation visuelle du taper artificiel aux extrémités. « Link Tip Sizes » synchronise les deux côtés.
- **Pressure Taper – Size** : sévérité de la transition épais→fin.
- **Pressure Taper – Opacity** : quantité de fondu de transparence aux extrémités.
- **Pressure Taper – Pressure** : utilise la pression Pencil pour un effilage naturel.
- **Pressure Taper – Tip** : bas = pointe fine, haut = pointe épaisse.
- **Pressure Taper – Tip Animation** : toggle de visualisation.
- **Touch Taper Slider** : effilage artificiel pour tracés au doigt (mêmes contrôles).
- **Classic Taper Toggle** : rendu de taper à l'ancienne.

### 5.4 Shape (forme) — apparence de la pointe
- **Shape Source** : importer une image ou choisir dans la Source Library. « Edit » = Shape Editor.
- **Shape Editor** : import photo/fichier/coller ; collection de formes par défaut.
- **Shape Behavior – Input Style** :
  - *Touch only* : rotation via propriétés Touch.
  - *Azimuth* : détecte le tilt du Pencil (effets calligraphiques).
  - *Azimuth and barrel roll* : rotation Apple Pencil Pro pilote l'orientation.
- **Touch Properties – Rotation** : rotation relative au trait (**-100 % à +100 %**, 0 % = orientation statique).
- **Scatter** : rotation aléatoire par tampon (indépendant de la direction).
- **Count** : plusieurs tampons par point (**jusqu'à 16**).
- **Count Jitter** : variation aléatoire du nombre (% du Count).
- **Randomized** : rotation aléatoire au départ du trait.
- **Flip X / Flip Y** : miroir horizontal/vertical.
- **Brush Roundness Graph** : cercle interactif ; nœud vert = rotation de base, nœuds bleus = écrasement.
- **Pressure Roundness** : écrasement selon pression.
- **Tilt Roundness** : écrasement selon inclinaison.
- **Roundness Vertical/Horizontal Jitter** : compression aléatoire le long du trait (pilotable par pression).
- **Shape Filtering** : No Filtering (détail max, bords crénelés) / Classic Filtering (adoucit, ancien) / Improved Filtering (anti-aliasing récent).

### 5.5 Grain (grain/texture) — texture dans la forme (métaphore « rouleau de peinture »)
- **Grain Source** : import photo/fichier/Source Library/coller. « Edit » = Grain Editor.
- **Grain Behavior** :
  - *Moving* : le grain est traîné avec le trait (effet strié, flou, plus « peinture »).
  - *Texturized* : texture fixe derrière le trait (net, effet pochoir).
- **Movement** : de faible (traîné) à fort (effet rouleau).
- **Scale** : taille de la texture dans la forme.
- **Zoom** : *Cropped* (taille fixe quelle que soit la brosse) / *Follow Size* (le grain suit la taille — Moving seulement).
- **Rotation** : étale le grain selon les changements de direction (0 % verrouillé, 100 % inverse, Follow Stroke ; Moving seulement).
- **Depth** : force du contraste de texture (min = invisible, max = sombre/vif). La pression affecte le contraste si Moving.
- **Depth Minimum** : seuil de contraste que la brosse ne peut dépasser (nécessite Depth Jitter/avancé).
- **Depth Jitter** : oscillation aléatoire texture/couleur (Moving seulement).
- **Offset Jitter** : placement aléatoire de la texture par trait. Off = motif constant.
- **Blend Mode** : mélange du grain avec la couleur de la brosse.
- **Brightness / Contrast** : éclaircir/assombrir et différencier zones claires/sombres.
- **Grain Filtering** : No / Classic / Improved (idem Shape).
- **3D Grain Behavior** : *Grain follows camera OFF* (motif fixe — mur de briques) / *ON* (motif suit l'angle caméra — tissu).
- **Grain Editor + Auto Repeat** (tuilage sans couture) :
  - *Grain Scale* : taille dans les tuiles.
  - *Rotate* : angle dans les tuiles.
  - *Border Overlap* : recouvrement des bords de tuile.
  - *Mask Hardness* : flou entre tuiles.
  - *Mirror Overlap* : miroir aux bords pour masquer les jointures.
  - *Pyramid Blending* : couture de motifs complexes multi-niveaux (bois, pierre).
- **Source Library** : 100+ textures cherchables. Astuce : chercher « Paper ».

### 5.6 Rendering (rendu) — priorité, cf. blend
- **Modes de rendu (du plus léger au plus lourd)** :
  1. *Light Glaze* : standard, le plus léger.
  2. *Uniformed Glaze* : style Photoshop.
  3. *Intense Glaze* : un peu plus lourd.
  4. *Heavy Glaze* : rendu fort conservant l'opacité.
  5. *Uniform Blending* : style Photoshop, approche caustique.
  6. *Intense Blending* : le plus lourd (brosses humides, flow complet).
- **Flow** : quantité de couleur/texture déposée.
- **Wet Edges** : adoucit/floute les bords (bavure de pigment).
- **Burnt Edges** : effet color burn aux chevauchements (assombrit les bords).
- **Burnt Edges Mode** : blend mode sélectionnable pour l'effet.
- **Blend Mode** : mode de fusion de **tout le trait** (pas seulement les bords).
- **Luminance Blending Toggle** : fond les valeurs de luminosité plutôt que les couleurs.
- **Alpha Threshold** : seuil d'opacité pixel (100 % opaque ou transparent). Bas = plus de pixels traités comme pleins ; haut = annule les pixels peu opaques. Utile pour bords nets.
- **Classic Normal Combine Mode Toggle** : comportement dual-brush de Procreate 5.3 (off par défaut).

### 5.7 Wet Mix (mélange humide)
- **Dilution** : ratio eau/peinture (plus = plus transparent).
- **Charge** : quantité de peinture au départ (les longs traits épuisent la peinture ; relever la brosse recharge).
- **Attack** : adhérence au canevas. Haut = application épaisse, uniforme. Réglages avancés : appliquer Attack à azimut/tilt/barrel roll.
- **Pull** : force de traînée (mélange les couleurs existantes du canevas).
- **Grade** : granularité/contraste de la texture.
- **Blur** : flou appliqué à la peinture du canevas.
- **Blur Jitter** : flou aléatoire par tampon.
- **Wetness Jitter** : ratio eau/peinture aléatoire par trait.

### 5.8 Color Dynamics (dynamiques de couleur)
- **Stamp Color Jitter (par tampon)** : Hue, Saturation, Lightness, Darkness, Secondary Color (jitter entre couleur primaire/secondaire).
- **Stroke Color Jitter (par trait entier)** : Hue, Saturation, Lightness, Darkness, Secondary Color.
- **Color Pressure (pression → couleur, 0–100 %)** : Hue (parcourt le spectre), Saturation (blanc → saturé), Brightness (blanc → noir), Secondary Color (primaire → secondaire).
- **Color Tilt (inclinaison → couleur)** : Hue, Saturation, Lightness, Secondary Color.
- **Color Barrel Roll (rotation Pencil Pro → couleur)** : Hue, Saturation, Lightness, Secondary Color.

### 5.9 Dynamics (dynamiques)
- **Speed (vitesse → apparence)** :
  - *Size* : **-100 %** (lent = fin) à **+100 %** (rapide = fin), 0 % = uniforme.
  - *Opacity* : -100 % à +100 %, 0 % = 100 % uniforme.
  - *Spacing* : plus haut = espacement accru avec la vitesse.
- **Jitter (aléatoire, indépendant de la vitesse)** :
  - *Size* : taille de tampon aléatoire.
  - *Opacity* : opacité de tampon aléatoire.

### 5.10 Apple Pencil
- **Pressure Graph** : courbe globale de pression (axe X = pression appliquée, axe Y = effet). Jusqu'à **4 nœuds**. Affecte Size, Opacity, Flow, Bleed.
- **Pressure – Size / Opacity / Flow / Bleed** : réponse individuelle à la pression.
- **Tilt (0–90°; contact physique ~16–30°, optimal 30–90°)** :
  - *Tilt Graph* : point de déclenchement (nœud bleu, ex. 45°).
  - *Tilt – Opacity / Gradation / Bleed / Size*.
  - *Tilt – Size Compression Toggle* : empêche la croissance de texture avec la taille.
- **Barrel Roll (rotation Pencil Pro)** :
  - *Size* : 0 % = épaisseur constante ; valeurs +/- amincissent/épaississent.
  - *Opacity* : None = 100 % ; hausse = baisse d'opacité en rotation.
  - *Bleed* : None = aucun ; hausse = bavure en rotation.
  - *Relative to Stroke Toggle* : ON = position de départ constante ; OFF = rotation initiale contrôlable.
- **Cursor Outline** : None / Contrast (gris dynamique selon fond) / Active Color (nécessite « Per Brush » dans Actions > Prefs > Advanced Cursor).
- **Hover** : opacité de la prévisu dans le curseur au survol (Disabled → Max 100 %). Slider « Estimated Pressure ».
- **Hover Fill** : None (contour seul) / Shape (couleur pleine) / All (texture + couleur).

### 5.11 Properties (propriétés)
- **Use Stamp Preview Toggle** : prévisu en tampon unique plutôt qu'en trait.
- **Orient to Screen Toggle** : OFF = orientation selon canevas ; ON = selon rotation de l'appareil.
- **Preview Size** : taille de prévisu dans la bibliothèque.
- **Smudge Pull** : force d'estompe quand la brosse sert de Smudge.
- **Maximum / Minimum Size** : limites du curseur de taille.
- **Maximum / Minimum Opacity** : limites du curseur d'opacité.

### 5.12 Materials (matériaux) — peinture 3D
- **Metallic – Amount** : 0 % (non métallique) → 100 % (métallique). La plupart des matériaux sont binaires.
- **Metallic Source** : texture niveaux de gris (blanc = effet, noir = pas d'effet). Metallic Editor.
- **Import** : Photo / Fichier / Source Library / Coller.
- **Auto Repeat (métallique)** : Grain Scale, Rotate, Border Overlap, Mask Hardness, Mirror Overlap, Pyramid Blending.
- **Scale** : taille de la source métallique.
- **Roughness – Amount** : 0 % (brillant) → 100 % (mat).
- **Roughness Source / Roughness Editor** : identique au métallique. Scale.
- Astuce : tester les brosses Materials sur des objets 3D de la Gallery.

### 5.13 Preview (prévisualisation)
- **Preview Render** : trait avec pression croissante puis décroissante (démontre les effets liés à la pression).
- **Use Stamp Preview Toggle** : tampon unique.
- **Size Slider** : taille de prévisu.
- **Pressure Minimum Slider** : relève les basses pressions (max = pression uniforme).
- **Pressure Scale Slider** : étend/contracte la plage de pression.
- **Wet Mix Toggle** : active/désactive Wet Mix en prévisu.
- **Tilt Angle Slider** : angle d'azimut/barrel roll démontré.

### 5.14 About this Brush (à propos)
- **Brush Title** : non éditable dans le Studio (5.4+) ; renommer via long-press > Rename.
- **Author Picture** : image d'auteur (via Photos, visible par les destinataires).
- **Made by Name** : nom du créateur (clavier).
- **Date Created** : date auto.
- **Signature Field** : signer au Pencil/doigt (ligne pointillée) ; (x) pour effacer.
- **Create New Reset Point** : sauvegarde l'état actuel comme point de retour (un seul par brosse).
- **Reset Brush** : revient au reset point (ou à l'état par défaut).
- Astuce : dupliquer une brosse pour des variantes avec reset points distincts.

### Images mentionnées (par attribut)
Stroke Path (tampons le long d'un chemin courbe, espacement variable) · Stabilization (comparatif lissé/non lissé) · Taper (motif fin-épais-fin) · Shape (forme ronde vs. irrégulière) · Grain (grain roulant dans la forme) · Rendering (comparatif de modes) · Wet Mix (dilution/mélange) · Color Dynamics (variations de couleur) · Dynamics (vitesse/jitter) · Apple Pencil (courbes pression/tilt avec nœuds) · Properties (prévisu bibliothèque) · Materials (métallique/rugosité) · Preview (trait à pression variable) · About (cadre auteur + ligne de signature).

### Pour Encre Infinie (synthèse Settings)
- **[DIRECT] Stroke Path / Spacing / Jitter** : cœur du moteur par rubans — l'espacement des tampons = pas d'échantillonnage du ruban. Facile et prioritaire.
- **[DIRECT] Taper** : Encre Infinie a déjà des rubans → mapper pression/vitesse aux extrémités = quelques lignes. Prioritaire.
- **[DIRECT] Apple Pencil > Pressure Graph** : courbe pression→taille/opacité/flow, exactement le mapping WebGL du ruban. Prioritaire.
- **[DIRECT] Dynamics (Speed→Size/Opacity, Jitter)** : le moteur connaît déjà la vitesse (dérivée du path).
- **[ADAPTÉ] Shape + Grain** : texture stampée via texture WebGL sur les quads du ruban ; Grain « Texturized » = échantillonnage d'une texture en espace écran, faisable. « Moving » (grain traîné) = **[DIFFICILE]** sur ruban vectoriel.
- **[ADAPTÉ] Rendering / Blend Mode** : blend GL (multiply, screen, add) applicable par trait/calque. Modes « Glaze vs Blending » (accumulation d'alpha vs. fondu) = à modéliser via compositing.
- **[DIFFICILE] Wet Mix** : simulation fluide (charge, pull, dilution) hors périmètre vectoriel — nécessiterait un buffer pixel + advection.
- **[DIFFICILE] Materials (metallic/roughness 3D)** : uniquement pertinent en peinture 3D — hors périmètre.
- **[DIRECT] About this Brush / reset points / Preview** : métadonnées + preview canvas, trivial.

---

## 6. Dual Brush (double brosse)

- **URL** : https://help.procreate.com/procreate/handbook/brushes/dual-brush
- **Résumé** : Combiner **deux brosses** pour un trait unique fusionnant leurs formes et grains.

### Créer
- Via Paint/Smudge/Erase dans le menu Brushes.
- Les deux brosses doivent être **dans le même set**.
- Impossible de combiner deux Dual Brushes, ou une brosse simple avec une Dual Brush.
- Depuis 5.4, les brosses par défaut sont combinables (si pas déjà Dual).
- Process : taper la 1re brosse (bleu vif = **Primary**), swipe pour la 2e (bleu foncé = **Secondary**), taper **Combine**.
- La Dual Brush hérite du nom de la Primary ; tap-hold pour renommer.

### Éditer
- Le Brush Studio affiche les deux prévisus en haut à gauche. Sélectionner une brosse (ligne bleue) et régler indépendamment.

### Combine Mode
- Dans les panneaux de prévisu étendus. Défaut « Normal » ; propose des modes de fusion (comme les blend modes de calque). Changements en temps réel.
- Compat legacy : toggle dans l'onglet Rendering pour l'ancien mode « Normal ».

### Uncombine
- Taper la prévisu Secondary → « Uncombine » pour re-séparer.

### Images
- Gestes 1-Finger Point / Left-Point.

### Pour Encre Infinie
- **[ADAPTÉ]** Combiner deux textures de brosse dans un même trait = 2 passes de texture + blend mode dans le shader du ruban. Faisable mais coûteux ; feature secondaire.

---

## 7. Import & Share (importer et partager)

- **URL** : https://help.procreate.com/procreate/handbook/brushes/brushes-share
- **Résumé** : Formats et méthodes d'import/export.

### Formats supportés
- Procreate : **.brush, .brushset, .brushlibrary**.
- Adobe Photoshop : **.abr**.

### Import
- **In-app** : bouton bibliothèque (haut droite) → « Import from Files ». Brosse seule → dossier « Imported » (haut) ; set → haut de bibliothèque ; bibliothèque → vue overview.
- **Association fichier** : taper un fichier (web/email) → invite d'import.
- **Drag & Drop** : depuis Files/apps compatibles ; multi-sélection (taper d'autres fichiers avant de glisser).

### Export
- **Drag & Drop** : press-and-hold une brosse pour la « ramasser », glisser vers une app compatible. Batch : sélectionner une brosse, taper d'autres, glisser l'ensemble.

### Images
- Gestes de pointage.

### Pour Encre Infinie
- **[ADAPTÉ]** Import/export via format JSON maison + API File/drag-drop web. Support .abr/.brush réels = **[DIFFICILE]** (formats binaires propriétaires).

---

## Top 10 à retenir pour le clone

1. **Trois outils partagent une bibliothèque** (Paint/Smudge/Erase). Encre Infinie a déjà brosse+gomme ; ajouter Smudge est un vrai chantier pixel — le traiter en option tardive.
2. **Stroke Path (Spacing + Jitter)** est le cœur du moteur par tampons ; c'est exactement notre échantillonnage de ruban. **Prioriser.**
3. **Taper** (effilage début/fin par pression/vitesse) : gain visuel énorme, coût faible sur un moteur à rubans. **Prioriser.**
4. **Apple Pencil > Pressure Graph** (courbe éditable 4 nœuds pression→taille/opacité/flow) : à cloner comme éditeur de courbe SVG. **Prioriser.**
5. **Dynamics Speed→Size/Opacity + Jitter** : le path fournit déjà la vitesse ; réutiliser.
6. **Rendering / Blend Mode par trait** + distinction Glaze (accumulation) vs Blending (fondu) : modéliser via compositing GL et alpha threshold.
7. **Shape + Grain** = deux textures (forme + grain « Texturized ») échantillonnées dans le shader ; le grain « Moving » est hors portée vectorielle.
8. **Éditeur Brush Studio à 3 zones** (attributs / sliders / Drawing Pad live) = patron d'UI directement transposable en `<canvas>` de preview temps réel.
9. **Mémoire de 4 réglages taille/opacité par brosse** + réglages persistés par brosse : simple, forte valeur UX.
10. **Wet Mix et Materials 3D sont hors périmètre** vectoriel (simulation fluide / PBR) — les documenter mais ne pas les viser.
