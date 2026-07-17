# Procreate Handbook — Transform

> Section « Transform » : « Étirer, déplacer et manipuler n'importe quelle partie de l'image pour des retouches rapides. »
> Sidebar : Overview, Interface and Gestures, Freeform, Uniform, Distort, Warp, Snapping, Interpolation.
> **Note redirections/URLs** : Interface and Gestures → `transform/transform-interface-gestures` ; Snapping → `transform/snapping` (sans préfixe `transform-`) ; Interpolation → `transform/transform-interpolate`.

---

## 1. Overview

- **URL** : https://help.procreate.com/procreate/handbook/transform
### Résumé
Quatre modes (Freeform, Uniform, Distort, Warp) plus fonctionnalités transverses : Interface & gestes (rotation, flip, fit-to-screen, magnétisme, nudge/zoom/pan), Snapping (alignement/aimantation), Interpolation (qualité de rendu des pixels au scaling).

---

## 2. Interface and Gestures

- **URL** : https://help.procreate.com/procreate/handbook/transform/transform-interface-gestures
### Résumé
Bouton Transform (flèche) dans la barre du haut. Boîte englobante avec nœuds bleus (redimension), nœud vert (rotation) et nœud jaune (rotation de la boîte). Barre d'outils avec les 4 modes, flip, rotate 45°, fit-to-screen, snapping, interpolation, reset.

### Inventaire exhaustif
**4 modes :**
- **Freeform** : étirer/écraser dans toute direction sans conserver le ratio (H et L indépendants).
- **Uniform** : conserve le ratio de l'image.
- **Distort** : effet de perspective (glisser les coins pour redimensionner une section, les nœuds centraux pour cisailler/incliner).
- **Warp** : maillage (mesh) pour effets 3D, replier l'image sur elle-même.

**Boîte englobante :**
- **Bounding Box** : contour en tirets = dimensions exactes du contenu.
- **Transformation Nodes** : petites poignées **bleues** aux milieux et coins (étirer/écraser/redimensionner).
- **Rotation Node** : poignée **verte** au-dessus, rotation autour du milieu, lecture d'angle en temps réel.
- **Bounding Box Adjust Node** : poignée **jaune** en dessous, fait pivoter la boîte elle-même.

**Barre d'outils :**
- Bouton Transform (flèche) ; sélecteurs Freeform/Uniform/Distort/Warp ; Flip Horizontal/Vertical ; Rotate 45° ; Fit to Screen ; toggle Snapping (avec sous-fonction Magnetics) ; sélecteur Interpolation (icône ronde) ; Reset.

**Interpolation (3 méthodes) :** Nearest Neighbor (net/précis, potentiellement crénelé) ; Bilinear (zone 2×2, plus lisse) ; Bicubic (zone 4×4, le plus lisse, potentiellement plus mou).

**Gestes :**
- **Move** : glisser à l'intérieur ou à l'extérieur de la boîte.
- **Scale** : pinch dans la boîte = mise à l'échelle uniforme ; pinch hors boîte = ajuste le canvas. Maintenir le bouton Transform inverse ce comportement.
- **Nudge** : taper hors de la boîte dans une direction ; l'incrément dépend du niveau de zoom.
- **Commit** : taper le bouton Transform pour valider et quitter.

**Saisie numérique :** taper les nœuds coin/côté (Freeform/Uniform) pour entrer des dimensions en pixels ; icône chaînon pour lier (Uniform) / délier (Freeform) X/Y ; taper le nœud vert pour saisir un angle en degrés (décimales OK) — positif = rotation à gauche, négatif = à droite.

**Fit to Screen** : avec Magnetics = maximise la couverture (peut rogner le débordement) ; sans Magnetics = maximise la taille sans rogner.

**Undo :** tap 2 doigts = undo, tap 3 doigts = redo ; toggle « Simplified Undos » (Settings) pour compresser ou préserver les étapes de Transform.

### Images / illustrations
Boîte englobante avec nœuds colorés (bleu/vert/jaune) ; barre d'outils Transform ; icônes de gestes (pinch, glisser).

---

## 3. Freeform

- **URL** : https://help.procreate.com/procreate/handbook/transform/transform-freeform
### Résumé
Mise à l'échelle et rotation **non-proportionnelles** : étirer sans conserver les dimensions.

### Inventaire exhaustif
- **Move** : glisser un doigt n'importe où (dans/hors boîte) pour déplacer. Astuce : taper hors boîte pour nudger par incréments.
- **Étirement non-uniforme** : glisser n'importe quel **nœud bleu** ; l'image s'ancre au nœud opposé (distorsion asymétrique). Les **nœuds coin** transforment H et V simultanément (le plus rapide). Ex. : transformer un carré en rectangle en tirant un côté.
- **Quick Scale (alternative uniforme)** : **pinch dans la boîte** = échelle uniforme (conserve les proportions tout en restant en Freeform) ; ancrage au centre exact de la boîte.
- **Snapping** : bouton dans la barre ; lignes **bleues** = accrochage aux autres calques, lignes **jaunes** = accrochage aux quadrants/centre du canvas ; **Magnetics** dans le menu Snapping pour placement sur un axe.

### Images / illustrations
Nœuds bleus tirés ; carré → rectangle ; gestes main (pinch, pointer).

---

## 4. Uniform

- **URL** : https://help.procreate.com/procreate/handbook/transform/transform-uniform
### Résumé
Déplacer/mettre à l'échelle/pivoter **en conservant les proportions**.

### Inventaire exhaustif
- **Move** : « touch and drag » n'importe où (dans/hors boîte).
- **Quick Scale (pinch)** : pinch dans la boîte = échelle uniforme, ancrage au **milieu exact** (rétrécit/grandit depuis le centre).
- **Node-Based Scaling** : glisser un nœud coin ou côté = échelle uniforme, ancrage au nœud opposé.
- **Snapping** : lignes bleues (autres calques) / jaunes (quadrants + centre du canvas) ; menu avec Magnetics (axe).

### Images / illustrations
Gestes main : pointer (glisser) et pinch-open (échelle).

---

## 5. Distort

- **URL** : https://help.procreate.com/procreate/handbook/transform/transform-distort
### Résumé
Perspective instantanée : simuler une surface 3D en inclinant l'objet ; cisaillement par les nœuds latéraux.

### Inventaire exhaustif
- **Move** : glisser un doigt n'importe où (dans/hors boîte) ; astuce nudge en tapant hors boîte.
- **Distort** : bouton Distort → glisser un **nœud coin** ; crée la perspective 3D en manipulant les coins indépendamment.
- **Shear (cisaillement)** : glisser un **nœud latéral** pour incliner/donner de la profondeur ; activer **Magnetics** restreint le mouvement à un seul axe.

### Images / illustrations
Objet en perspective/incliné ; gestes main un doigt.

---

## 6. Warp

- **URL** : https://help.procreate.com/procreate/handbook/transform/transform-warp
### Résumé
Maillage (mesh) déformable façon filet : plier/envelopper l'image, avec contrôle avant/milieu/arrière par nœud et un mode Advanced Mesh haute densité.

### Inventaire exhaustif
- **Warp Mesh** : grille sur le contenu ; glisser les coins, côtés ou points internes pour déformer dans toute direction ; **replier l'image sur elle-même** en tirant un coin vers le centre du mesh.
- **Contrôle de nœud (superposition)** : taper un nœud individuel révèle des options de position — **front / middle / back** — déterminant le recouvrement (envelopper « au-dessus » ou « en dessous » d'autres parties). Sans ce menu, les nœuds passent au **front** par défaut.
- **Advanced Mesh** : bouton dédié activant un mode précision — points de contrôle à **chaque intersection** de la grille (contrôle fin).
- **Design visuel** : boîte englobante à **bordure pleine** (et non tirets animés comme les autres modes) pour distinguer Warp.

### Images / illustrations
Grille mesh déformée, repli de l'image ; indicateurs de gestes ; démonstrations de mesh.

---

## 7. Snapping

- **URL** : https://help.procreate.com/procreate/handbook/transform/snapping
### Résumé
Deux fonctions indépendantes ou combinées : **Snapping** (accrochage aux guides) et **Magnetics** (aimantation sur axe), avec sliders Distance et Velocity.

### Inventaire exhaustif
- **Toggle Snapping** : extrême gauche de la barre Transform (on/off).
- **Toggle Magnetics** : fonction séparée ; peut fonctionner seule ou avec Snapping ; permet de glisser/mettre à l'échelle le long d'un **seul axe**.
- **Retour visuel** : lignes **bleues** = aligner avec d'autres images du canvas ; lignes **jaunes** = aligner sur le canvas lui-même ; la boîte englobante détermine le calcul d'accrochage.
- **Distance Slider** : distance en pixels avant accrochage, de **1 px** (alignement très précis requis) à **50 px** (accroche de plus loin) ; à 50, le contenu « saute » et s'accroche à tout guide.
- **Velocity Slider** : seuil de vitesse déclenchant les guides — **None** (aucun guide) / valeurs basses (guides seulement en mouvement lent) / **Max Velocity** (guides sauf mouvement rapide).
- **Magnetics** : verrouille le mouvement sur un axe (tente des incréments de **15°**) ; maintenir un autre doigt sur le canvas verrouille sur l'axe établi.

### Images / illustrations
Panneau avec sliders Distance/Velocity et toggles Snapping/Magnetics ; lignes-guides bleues/jaunes.

---

## 8. Interpolation

- **URL** : https://help.procreate.com/procreate/handbook/transform/transform-interpolate
### Résumé
Méthode de recalcul des pixels lors du scaling/rotation/transform. Trois modes, du plus rapide/net au plus lisse/lent.

### Inventaire exhaustif
- **Nearest Neighbor** : le plus simple/rapide ; évalue **1 pixel** de chaque côté des bords ; résultat potentiellement crénelé ; idéal transformation unique rapide.
- **Bilinear** (**défaut**) : analyse une zone **2×2** ; moyenne pondérée des 4 pixels voisins ; plus lisse, charge modérée ; polyvalent.
- **Bicubic** : examine **16 pixels** voisins (4×4), priorise ceux proches des bords ; le plus lent mais « le résultat le plus lisse et précis » ; qualité pro.
- **UI** : contrôle en icône ronde (2e depuis la droite) dans la barre Transform ; l'icône reste identique quel que soit le mode, seul le libellé change.
- **Note qualité** : les transformations répétées **dégradent progressivement** la qualité (comme des photocopies successives) — minimiser les re-transformations d'une même zone.

### Images / illustrations
Comparatif de bords selon le mode d'interpolation ; icône ronde du sélecteur.

---

## Notes UI / thème (Transform)
- **Nœuds colorés** codant la fonction : **bleu** (redimension), **vert** (rotation contenu), **jaune** (rotation de la boîte) — signalétique très lisible à copier.
- Boîte en **tirets animés** pour Freeform/Uniform/Distort, **bordure pleine** pour Warp (distinction du mode).
- Lignes-guides **bleues** (autres calques) / **jaunes** (canvas) partout où il y a accrochage — vocabulaire visuel cohérent.
- Barre d'outils Transform en bas ; réglages fins (interpolation, snapping) accessibles en pop-over.
- Saisie numérique via clavier iOS sur les nœuds (dimensions px) et le nœud vert (angle).

---

## Pour Encre Infinie

> Rappel : Transform **enrichira notre lasso/sélection**. Notre moteur étant vectoriel, la plupart des transforms sont **exactes et non-destructives** (matrices affines) — un avantage sur le raster.

| Fonctionnalité | Adaptabilité web | Intérêt |
|---|---|---|
| Freeform (scale non-uniforme) | **Direct** — matrice de scale X/Y indépendante | Élevé |
| Uniform (scale proportionnel) | **Direct** — scale lié + rotation | Élevé |
| Rotation (nœud vert, lecture d'angle) | **Direct** — matrice de rotation, saisie d'angle | Élevé |
| Distort (perspective 4 coins) | **Adapté** — homographie / transform CSS `matrix3d` ou warp de mesh | Élevé |
| Shear (cisaillement) | **Direct** — matrice de skew | Moyen-élevé |
| Warp mesh + Advanced Mesh + front/back | **Difficile** — déformation par grille ; sur vectoriel, subdiviser les rubans ou warp de bitmap ; ordre z par nœud complexe | Moyen |
| Flip H/V, Rotate 45°, Fit to Screen | **Direct** | Élevé |
| Snapping (lignes bleues/jaunes, Distance/Velocity) | **Direct** — guides d'alignement classiques (Distance/Velocity en px et seuil) | Élevé |
| Magnetics (verrou d'axe, incréments 15°) | **Direct** — contrainte d'axe + snapping angulaire | Élevé |
| Interpolation (NN/Bilinear/Bicubic) | **Peu pertinent en vectoriel** — le rendu vectoriel ne « pixelise » pas ; utile seulement pour les calques image importés | Faible-moyen |
| Nudge, pinch-to-scale, undo/redo 2/3 doigts | **Direct** | Élevé |
| Nœuds colorés (bleu/vert/jaune) | **Direct** — copier la signalétique | Élevé (polish) |

**Synthèse** : Transform est **le meilleur candidat direct** de tout le lot car nos rubans vectoriels se transforment par matrices affines sans perte. Priorité : Freeform/Uniform/rotation/flip + **Snapping/Magnetics** (guides bleus/jaunes, Distance/Velocity, verrou d'axe, 15°). Distort (perspective 4 coins) est faisable via homographie. **Warp mesh** est le seul morceau vraiment coûteux. **Interpolation** est quasi non-pertinente pour du vectoriel (ne servira qu'aux images bitmap importées).

---

## Top 10 à retenir pour le clone
1. **Boîte englobante à nœuds colorés** : bleu = redimension, vert = rotation du contenu, jaune = rotation de la boîte — signalétique à reproduire.
2. **4 modes** : Freeform (scale libre X/Y), Uniform (proportionnel), Distort (perspective 4 coins), Warp (mesh) — tout par matrices affines côté vectoriel sauf Warp.
3. **Rotation avec lecture d'angle temps réel** et saisie numérique en degrés (positif = gauche, négatif = droite).
4. **Snapping** : lignes-guides **bleues** (autres calques) et **jaunes** (canvas : quadrants + centre).
5. **Distance Slider (1→50 px)** et **Velocity Slider (None→Max)** pour régler finement l'accrochage.
6. **Magnetics** : verrou sur un seul axe + accrochage angulaire par incréments de **15°** (maintenir un doigt pour figer l'axe).
7. **Flip Horizontal/Vertical, Rotate 45°, Fit to Screen** comme actions rapides de la barre.
8. **Gestes** : glisser = move, pinch dans la boîte = scale uniforme, tap hors boîte = nudge, tap sur bouton Transform = commit ; undo/redo 2/3 doigts.
9. **Warp mesh** avec option **Advanced Mesh** (points à chaque intersection) et contrôle d'ordre front/middle/back par nœud — feature avancée à budgéter.
10. **Interpolation (NN/Bilinear=défaut/Bicubic)** : à n'implémenter que pour les calques image importés ; avertir de la dégradation par transformations répétées.
