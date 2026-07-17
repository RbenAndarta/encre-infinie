# Recherche — Le système d'outils de Procreate

> Document de référence pour le projet **Encre Infinie** (clone web de canvas infini de dessin, stack WebGL/PixiJS, moteur de tessellation de rubans).
> Objectif : documenter précisément comment Procreate structure ses outils, puis en extraire une feuille de route priorisée pour notre clone.
> Sources : Procreate Handbook officiel (help.procreate.com) + articles techniques. Voir la section Sources en fin de document.

---

## 1. Le système de brosses

Procreate sépare **deux niveaux** de contrôle des brosses :

- **UI rapide (barre latérale)** : réglages qu'on manipule en dessinant, sans ouvrir de panneau.
- **Brush Studio** : l'éditeur complet, ouvert en tapant sur une brosse. Une douzaine d'onglets, ~120 paramètres.

### 1.1 UI rapide — barre latérale (sidebar)

La barre latérale flottante (gauche ou droite) expose seulement **3 contrôles**, ceux qu'on ajuste en flux de dessin :

| Contrôle | Position | Comportement |
|---|---|---|
| **Taille de brosse** | Curseur haut | Glisser vers le haut = plus épais. Tap n'importe où = saut à cette valeur. Maintenir + glisser latéralement = ajustement fin. |
| **Opacité** | Curseur bas | Idem, opacité du trait courant. |
| **Modify (bouton carré)** | Milieu | Tap = pipette. Ou maintenir Modify + tap sur le canvas de l'autre main = pipette à la volée. |

Astuce transversale : **tous** les curseurs Procreate (sidebar, panneaux) supportent le mode précision — on saisit le curseur, on éloigne le doigt de la barre, puis on glisse haut/bas pour des incréments fins.

### 1.2 Brush Studio — l'éditeur complet

Onglets et paramètres clés (les plus pertinents pour nous sont marqués ⭐) :

**Stroke Path (tracé)** — comportement du trait le long du chemin
- **Spacing** ⭐ : fréquence à laquelle la pointe se « tamponne » le long du tracé. À 0 %, les tampons fusionnent en un trait fluide ; élevé = chapelet de formes espacées.
- **Spacing Jitter** : variabilité aléatoire de l'espacement (un minimum existe toujours, donc effet visible même à Spacing 0).
- **Jitter (Lateral)** : décale les tampons perpendiculairement au trait.
- **Jitter (Linear)** : décale les tampons le long du trait.
- **Fall Off** ⭐ : le trait part à pleine opacité puis s'estompe avec la longueur. Off = pas d'estompe.

**Stabilization (stabilisation)** — le cœur de la « sensation » Procreate
- **StreamLine (Amount)** ⭐⭐ : lisse les tremblements de la ligne. Essentiel pour l'encrage et la calligraphie. Élevé = trait très lisse et régulier ; bas = trait naturel.
- **StreamLine (Pressure)** : durée d'application de la pression.
- **Stabilization (Amount)** : moyenne mobile du tracé pour lisser.
- **Motion Filtering (Amount / Expression)** : lissage algorithmique avancé + restauration de l'expressivité.

**Taper (fuseau des extrémités)** ⭐⭐
- **Pressure Taper** (curseur visuel) : allonge artificiellement le fuseau au début/fin du trait. On déplace les poignées vers le centre pour rallonger.
- **Pressure Taper — Size / Opacity** : sévérité de la transition et transparence aux pointes.
- **Touch Taper** (Size / Opacity) : même chose pour les traits au doigt.
- **Classic Taper (toggle)** : revient à l'ancien comportement.

**Shape (forme de la pointe)**
- **Shape Source** : image importée pour la pointe de brosse.
- **Rotation, Scatter** : orientation / dispersion aléatoire de la forme par tampon.
- **Count / Count Jitter** : plusieurs tampons par point (jusqu'à 16).
- **Flip X/Y, Randomized** : retournement, rotation initiale aléatoire.
- **Roundness** (graphe + Pressure Roundness + Tilt Roundness) : écrasement de la forme selon pression / inclinaison.
- **Shape Filtering** : anticrénelage (No / Classic / Improved).

**Grain (grain/texture)** — texture *dans* le trait (raster, hors de notre moteur actuel)
- Grain Source, Moving/Texturized, Movement, Scale, Zoom, Rotation, Depth (+ Minimum / Jitter), Offset Jitter, Blend Mode, Brightness/Contrast, Grain Filtering.

**Rendering (rendu)**
- **Rendering Mode** : Light / Uniform / Intense / Heavy Glaze, Uniform / Intense Blending (façon dont les passages se superposent).
- **Flow** ⭐ : quantité de couleur déposée (distinct de l'opacité : Flow = dépôt par tampon, Opacity = plafond du trait).
- **Wet Edges** : adoucit/floute les bords.
- **Burnt Edges, Blend Mode, Luminance Blending, Alpha Threshold**.

**Wet Mix (mélange humide)** — simulation peinture (aquarelle/huile)
- Dilution, Charge, Attack, Pull, Grade, Blur, Blur Jitter, Wetness Jitter.

**Color Dynamics (dynamique de couleur)**
- **Stamp / Stroke Jitter** sur Hue, Saturation, Lightness, Darkness, Secondary Color (variation aléatoire par tampon ou par trait).
- **Pressure → Hue/Saturation/Brightness/Secondary** : la pression décale la couleur.
- **Tilt → Hue/Saturation/Lightness/Secondary** : l'inclinaison décale la couleur.
- **Barrel Roll → …** (Apple Pencil Pro).

**Dynamics (dynamique)**
- **Speed → Size / Opacity / Spacing** : la vitesse du trait module taille/opacité/espacement.
- **Jitter Size / Opacity** : variation aléatoire par tampon.

**Apple Pencil** — le mapping pression/inclinaison, cœur de l'expressivité
- **Pressure Graph** ⭐⭐ : la courbe globale pression → réponse (non linéaire, éditable).
- **Pressure → Size** ⭐⭐ : la pression fait varier l'épaisseur.
- **Pressure → Opacity** ⭐ : la pression fait varier l'opacité.
- **Pressure → Flow / Bleed**.
- **Tilt Graph** (angle de déclenchement 0–90°) → **Tilt Opacity / Gradation / Bleed / Size**.
- **Barrel Roll → Size / Opacity / Bleed** (Pencil Pro).
- **Cursor Outline / Hover Opacity / Hover Fill** : aperçu du curseur au survol.

**Properties (propriétés globales de la brosse)** ⭐
- **Maximum / Minimum Size** ⭐ : bornes hautes/basses de taille (définit la plage utile du curseur sidebar).
- **Maximum / Minimum Opacity** ⭐ : bornes d'opacité.
- **Smudge Pull** : intensité de l'outil doigt.
- **Use Stamp Preview, Orient to Screen, Preview Size**.

**Materials** (peinture 3D) et **About this Brush** (métadonnées auteur, reset points) — hors périmètre.

### 1.3 Lecture pour notre moteur

Notre moteur = **tessellation de rubans WebGL**, pas de brosses texturées raster. Ce qui est directement transposable :
- Tout le bloc **Stroke Path** (spacing/jitter → modulation de la largeur/position du ruban), **Taper**, **StreamLine**, **Fall Off**.
- Le mapping **pression → taille / opacité** avec courbe éditable (Pressure Graph).
- **Min/Max Size & Opacity** (Properties) : trivial et à fort impact.
- **Flow vs Opacity** : distinction simple à implémenter si on gère l'accumulation par segment.

Ce qui demande un moteur raster (repoussé) : **Grain**, **Wet Mix**, **Shape Source** (pointe image), **Rendering modes** type glaze/blending, **Materials 3D**.

---

## 2. Le sélecteur de couleurs

Le panneau Couleurs propose **4 onglets** partageant la même palette active en bas :

| Onglet | Contenu | Usage |
|---|---|---|
| **Disc** ⭐ | Anneau de teinte (Hue) extérieur + disque Saturation/Brightness intérieur zoomable | Sélection tactile fine, le mode par défaut. |
| **Classic** ⭐ | Carré HSB + 3 curseurs Hue / Saturation / Brightness | Sélection traditionnelle et prévisible. |
| **Harmony** | Suggestions harmoniques (complémentaire, analogue…) basées sur la couleur active | Génération de palettes cohérentes. |
| **Value** ⭐ | Curseurs de précision + valeurs numériques HSB **et hexadécimal** | Saisie exacte / hex. |

**Pipette (Eyedropper)** ⭐ : accessible en haut à gauche du panneau (Active Color > Eyedropper), via le bouton **Modify** de la sidebar, ou par le geste maintien Modify + tap. Prélève la couleur sous le point.

**ColorDrop (remplissage)** ⭐ : on glisse la couleur active (pastille) depuis le panneau **directement sur le canvas** pour remplir une zone. En maintenant sans relâcher, un curseur **ColorDrop Threshold** apparaît : glisser règle l'agressivité du débordement au-delà des contours.

**Palettes** ⭐ :
- Procreate fournit plusieurs palettes standard.
- Création : bouton **+** dans le panneau. Options incluant **palette depuis une image** (extraction automatique des couleurs dominantes d'une photo de la bibliothèque).
- **Import** de palettes (fichiers `.swatches`), et définition d'une palette par défaut.

### Lecture pour notre moteur
Notre palette actuelle = 6 couleurs fixes. Chantier couleur à haute valeur / faible effort :
1. Roue **Disc** ou carré **Classic** HSB (canvas 2D, pas besoin de WebGL).
2. Saisie **hex** (Value).
3. **Pipette** (lecture d'un pixel du framebuffer WebGL — attention : lire le rendu composé, pas une couche isolée).
4. **Palettes personnalisées** (persistées en localStorage/IndexedDB) + extraction depuis image.
- ColorDrop (flood fill) est plus coûteux sur canvas infini (nécessite rasterisation d'une région) → à repousser.

---

## 3. Gestes et ergonomie

Procreate est célèbre pour son ergonomie « une main sur le canvas, une sur le Pencil ». Gestes clés :

**Annuler / rétablir / effacer**
- **Deux doigts tap** = Undo ⭐⭐ (doigts joints ou écartés ; notification du geste annulé en haut). Maintien deux doigts = undo répété.
- **Trois doigts tap** = Redo.
- **Trois doigts frottement** (aller-retour latéral) = efface la couche entière.
- **Trois doigts glissement bas** = menu flottant Couper / Copier / Coller.

**Navigation**
- **Pincer** = zoom in/out.
- **Pincer + tourner** = rotation du canvas.
- **Pincer rapide** = ajuster à l'écran.
- **Quatre doigts tap** = plein écran (l'interface se rétracte).

**Dessin assisté**
- **QuickShape** ⭐⭐ : dessiner puis **maintenir** en fin de trait → la forme se lisse en version parfaite (ligne droite, cercle, rectangle, ellipse). Un second doigt qui tape pendant le maintien contraint la forme (angles droits, cercle parfait…).
- **QuickMenu** ⭐ : menu radial de 6 raccourcis configurables, déclenché par un geste au choix (ex. tap un doigt au Pencil), configurable dans Actions > Prefs > Gesture controls.

**Curseurs** : mode précision universel (voir §1.1).

**Gomme = même moteur de brosse** ⭐⭐ : la gomme utilise **exactement le même moteur et les mêmes brosses** que l'outil Peinture (on peut effacer avec n'importe quelle brosse, avec sa dynamique de pression). Point d'architecture important : chez nous, Peinture / Gomme / (Smudge) devraient partager le même pipeline de génération de trait, la gomme ne différant que par le mode de composition (destination-out).

### Lecture pour notre moteur
- **Deux doigts = undo** et **QuickShape** sont des marqueurs identitaires forts, peu coûteux (détection de gestes multi-touch + reconnaissance de forme géométrique sur les points du trait).
- **Curseurs sidebar** taille/opacité : quasi gratuits, énorme gain d'ergonomie vs menus.
- Unifier Peinture/Gomme sur le même moteur de ruban dès maintenant évite une dette d'architecture.

---

## 4. Calques (l'essentiel)

- **Opacité par calque** ⭐ : curseur dédié (geste deux doigts sur le calque pour l'ajuster directement).
- **Modes de fusion** ⭐ : par défaut Normal/opaque. Modes principaux organisés en familles :
  - *Assombrir* : Multiply, Darken, Color Burn, Linear Burn.
  - *Éclaircir* : Screen, Add, Lighten, Color Dodge.
  - *Contraste* : Overlay, Soft Light, Hard Light.
  - *Différence* : Difference, Exclusion.
  - *Composant* : Hue, Saturation, Color, Luminosity.
- **Alpha Lock** ⭐ : verrouille la transparence — on ne peint que sur les pixels déjà présents (geste deux doigts swipe droite sur le calque).
- **Clipping Mask** ⭐ : « écrête » le calque actif sur le calque du dessous (forme + visibilité du parent contrôlent l'enfant). Reste un calque à part entière (opacité + blend mode propres).
- **Layer Mask** : masque niveaux de gris ; noir cache, blanc révèle, gris = opacité partielle. Non destructif.

### Lecture pour notre moteur
- **Opacité par calque** + **Normal / Multiply / Screen / Overlay / Add** couvrent 90 % des usages et sont des shaders de composition simples en WebGL.
- **Alpha Lock** et **Clipping Mask** sont bon marché une fois qu'on a un système de calques (masquage au moment de la composition).
- Layer Masks = plus lourd (couche grayscale associée) → vague ultérieure.

---

## 5. La « sensation » Procreate

Ce qui fait la réputation tactile de Procreate — et nos points de vigilance :

1. **Latence minimale** ⭐⭐ : Apple Pencil ~9 ms (contre ~20 ms avant iPadOS 13). Combine optimisation Metal, prédiction tactile et traitement des événements en milieu de frame. Pour nous : viser le rendu du trait dans la même frame que l'input, traiter les `pointerrawupdate` / coalesced events, éviter tout travail lourd sur le thread principal pendant le trait.
2. **Prédiction du trait** : Procreate consomme les *predicted touches* d'iPadOS pour tracer légèrement en avance et masquer la latence résiduelle. Équivalent web : extrapoler les 1–2 prochains points à partir de la vélocité pour l'affichage provisoire.
3. **StreamLine** ⭐⭐ : le lissage temps réel qui transforme un trait tremblant en ligne nette. C'est le facteur n°1 du ressenti « pro » à l'encrage. Peu coûteux, énorme impact perçu.
4. **Moteur Metal natif (Valkyrie)** : 64-bit, GPU, garde de grands canvas fluides au zoom/pan. Notre analogue = WebGL/PixiJS bien optimisé (batching, pas de reflow, tessellation GPU).
5. **Cohérence du moteur** : peinture, gomme, smudge partagent le même moteur → comportement homogène et prévisible.

---

## 6. Feuille de route pour Encre Infinie

Priorisation **valeur/effort**, en tenant compte de notre moteur (tessellation de rubans WebGL, **pas** de brosses texturées raster). État actuel : 4 brosses, palette 6 couleurs, gomme, lasso, undo illimité, zoom infini.

### Vague 1 — Réglages de brosse essentiels (le ressenti « pro » à moindre coût)

| # | Feature | Valeur | Effort | Note moteur |
|---|---|---|---|---|
| 1 | **Curseurs sidebar taille + opacité** (avec mode précision) | Élevée | Faible | UI pure, aucun changement moteur. |
| 2 | **StreamLine** (lissage temps réel réglable) | Très élevée | Faible/Moyen | Moyenne mobile / filtre sur les points avant tessellation. LE facteur de ressenti. |
| 3 | **Pression → taille** avec **Pressure Graph** éditable | Très élevée | Moyen | Module la largeur du ruban ; courbe non linéaire. |
| 4 | **Pression → opacité** | Élevée | Faible | Sur `pointerEvent.pressure`. |
| 5 | **Taper** (fuseau début/fin de trait) | Élevée | Faible/Moyen | Largeur du ruban → 0 sur les N premiers/derniers points. |
| 6 | **Min/Max Size & Min/Max Opacity** par brosse | Moyenne | Faible | Bornes de la plage ; trivial. |
| 7 | **Fall Off** (estompe sur la longueur) | Moyenne | Faible | Opacité décroissante le long du ruban. |
| 8 | **Gomme = même moteur de brosse** (unifier le pipeline) | Élevée | Faible* | *Faible si fait tôt, dette si repoussé. Compositing destination-out. |

### Vague 2 — Couleurs complètes + dessin assisté

| # | Feature | Valeur | Effort | Note moteur |
|---|---|---|---|---|
| 9 | **Sélecteur couleur Disc/Classic HSB** | Très élevée | Moyen | Canvas 2D indépendant du moteur. |
| 10 | **Saisie hexadécimale + curseurs Value** | Élevée | Faible | Champ texte + parsing. |
| 11 | **Pipette (eyedropper)** geste maintien | Élevée | Faible/Moyen | `readPixels` du framebuffer composé. |
| 12 | **Palettes personnalisées** (créer / sauver / défaut) | Élevée | Moyen | Persistées en IndexedDB. |
| 13 | **Palette depuis image** (extraction couleurs) | Moyenne | Moyen | Quantification (median cut / k-means) côté client. |
| 14 | **QuickShape** (maintien = forme parfaite) | Très élevée | Moyen | Détection de maintien + reconnaissance ligne/cercle/rect sur les points. |
| 15 | **Deux doigts = undo, trois doigts = redo** | Élevée | Faible | Détection multi-touch ; on a déjà l'undo illimité. |
| 16 | **Spacing / Jitter** de tracé | Moyenne | Moyen | Module position/largeur des segments du ruban. |

### Vague 3 — Calques et fusion

| # | Feature | Valeur | Effort | Note moteur |
|---|---|---|---|---|
| 17 | **Calques + opacité par calque** | Très élevée | Élevé | Chaque calque = render target ; compositing en fin de frame. |
| 18 | **Modes de fusion** (Normal, Multiply, Screen, Overlay, Add) | Élevée | Moyen | Shaders de blend au moment de la composition. |
| 19 | **Alpha Lock** | Moyenne | Faible | Masquage à la composition, une fois les calques en place. |
| 20 | **Clipping Mask** | Moyenne | Faible/Moyen | Écrêtage sur l'alpha du calque du dessous. |
| 21 | **Prédiction de trait** (extrapolation vélocité) | Élevée | Moyen | Réduit la latence perçue ; à calibrer après la Vague 1. |

**Repoussé (nécessite un moteur raster / hors ruban)** : Grain/texture de pointe, Shape Source (pointe image), Wet Mix (aquarelle/huile), Rendering modes glaze/blending, ColorDrop flood-fill sur canvas infini, Layer Masks grayscale, Materials 3D, Color Dynamics complet.

**Recommandation de séquencement** : faire #8 (unification gomme) et #2 (StreamLine) très tôt — le premier évite une dette d'architecture, le second offre le plus gros gain de ressenti perçu par ligne de code. La Vague 1 seule rapproche déjà nettement le feeling de Procreate.

---

## Sources

- [Brush Studio Settings — Procreate Handbook](https://help.procreate.com/procreate/handbook/brushes/brush-studio-settings)
- [Brush Studio — Procreate Handbook](https://help.procreate.com/procreate/handbook/brushes/brush-studio)
- [Colors Interface — Procreate Handbook](https://help.procreate.com/procreate/handbook/colors/colors-interface)
- [Gestures — Procreate Handbook](https://help.procreate.com/procreate/handbook/interface-gestures/gestures)
- [QuickMenu — Procreate Handbook](https://help.procreate.com/procreate/handbook/interface-gestures/quickmenu)
- [Interface — Procreate Handbook](https://help.procreate.com/procreate/handbook/interface-gestures/interface)
- [Mask — Procreate Handbook](https://help.procreate.com/procreate/handbook/layers/layers-mask)
- [Masks and Channels in Procreate — RetroSupply](https://www.retrosupply.co/blogs/tutorials/masks-and-channels-in-procreate)
- [Introducing PencilKit — WWDC19 (Apple Developer)](https://developer.apple.com/videos/play/wwdc2019/221/)
- [Apple Pencil latency improvements — MacRumors](https://www.macrumors.com/2019/06/21/apple-pencil-latency-ipados-developers/)
- [Procreate Brush Studio Explained — Paperlike](https://paperlike.com/blogs/paperlikers-insights/procreate-brush-studio-explained)
