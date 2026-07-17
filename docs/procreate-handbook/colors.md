# Procreate Handbook — Section « Colors »

Analyse exhaustive pour le clone web **Encre Infinie**. Source : https://help.procreate.com/procreate/handbook/colors (handbook version 5.4).

Légende « Pour Encre Infinie » : **[DIRECT]** transposable web · **[ADAPTÉ]** équivalent web nécessaire · **[DIFFICILE]** dépend du matériel/OS Apple.

> Note : Reda indique que couleurs/QuickShape sont **déjà en place** dans Encre Infinie. Cette section sert donc surtout à **enrichir/valider** le sélecteur de couleurs existant.

---

## 0. Overview

**URL** : https://help.procreate.com/procreate/handbook/colors — pas de redirection.

Hub de gestion des couleurs. Modes : **Disc** (teinte + saturation), **Classic** (sliders traditionnels + carré), **Harmony** (schémas automatiques), **Value** (précision numérique/hex), **Palettes** (swatches), **Profiles** (écran/impression).

---

## 1. Interface

**URL** : https://help.procreate.com/procreate/handbook/colors/colors-interface — pas de redirection.

### Résumé
Le panneau Colors est le hub de choix/modif/sauvegarde de couleur. Composants empilés verticalement, 5 onglets de mode, panneau détachable (Color Companion), et outils de remplissage/échantillonnage (ColorDrop, SwatchDrop, Eyedropper, Recolor).

### Inventaire exhaustif

**Composants du panneau**
- **Active Color** (haut droite) : couleur courante ; tap = ouvrir le panneau ; appui long = permuter courante/précédente.
- **Primary / Secondary** : deux rectangles côte à côte (primaire à gauche, secondaire à droite) ; le secondaire alimente les **Color Dynamics** des brosses.
- **Reticle** : cercle transparent déplaçable dans la roue ; un second réticule affiche un cercle scindé (nouvelle couleur à droite / dernière couleur History à gauche) pour comparer.
- **History** : **10 dernières couleurs** ; se remplit à l'usage, les nouvelles chassent les anciennes ; bouton **Clear**.
- **Active Palette** : en bas du panneau, présente sur tous les onglets ; changeable via l'onglet Palettes.

**Onglets de mode (bas du panneau)** : Color Disc · Classic · Harmony · Value · Palettes.

**Color Companion** : panneau détachable et flottant ; poignée grise en haut pour déplacer ; version simplifiée une fois détaché ; bouton **X** = retour au dock. Son onglet Palettes affiche l'History en haut (vue Compact ou Cards).

**Outils de remplissage / échantillonnage**
- **ColorDrop** : glisser l'Active Color sur le canvas = remplissage jusqu'à une frontière (contour, zone d'autre couleur). **Threshold** : maintenir sans relâcher = barre bleue ; glisser gauche = moins de bavure, droite = plus agressif ; réglage mémorisé à **97,6% max** (anti-débordement). **Continue Filling** : re-tap pour remplir d'autres zones. **ColorDrop with Hover** : double-tap Pencil (iPad Pro compatibles, iPadOS 16.1+) = point coloré en survol pour placement précis.
- **SwatchDrop** : glisser une swatch depuis une palette sur le canvas = remplissage (même logique de frontière et **Threshold 97,6% max**).
- **Eyedropper (pipette)** :
  - Touch-and-hold sur le canvas = pipette, glisser puis relâcher ; loupe = nouvelle couleur (haut) vs courante (bas).
  - Dual-finger : pendant la pipette, un 2e doigt bascule échantillon calque actif ↔ image composite.
  - Modify : maintenir Modify + taper le canvas (une main) = pipette une-main ; taper Modify (sans maintenir) = pipette flottante jusqu'au drag.
  - Réglages : Actions → Prefs → Gesture Controls → Eyedropper (Touch / Pencil).
- **Recolor** (via QuickMenu) : change les couleurs du calque avec aperçu live ; crosshair au centre ; glisser sur une zone, choisir l'Active Color, régler le **Flood slider** (bas) — plus à droite = plus de bavure vers les teintes proches ; tap canvas pour valider et recommencer.

**Toggle History/Palette** : sur petits iPads, bouton ellipsis pour basculer palette active ↔ History ; on peut vider l'History depuis l'ellipsis.

### Notes UI / thème
Fond sombre, texte clair, accents bleus pour l'interactif ; roue de couleur en dégradé circulaire ; cercles scindés pour comparaison ; icônes de mains pour les gestes.

### Pour Encre Infinie
- **Active Color + Primary/Secondary + History (10) + Clear** **[DIRECT]** — modèle complet pour notre panneau couleur.
- **Color Companion détachable/flottant** **[ADAPTÉ]** — panneau déplaçable (draggable) en web ; bon pour desktop.
- **ColorDrop / SwatchDrop (fill par glisser + threshold)** **[ADAPTÉ]** — en vectoriel, le remplissage de zone est différent (pas de flood pixel) : à concevoir comme remplissage de forme fermée / région ; le **threshold** perd son sens exact mais la métaphore « glisser une couleur pour remplir » reste **[DIRECT]**.
- **Eyedropper** **[DIRECT]** — échantillonnage à l'écran (canvas WebGL → lecture pixel).
- **Recolor avec flood slider** **[ADAPTÉ]** — remplacement de couleur par proximité ; utile plus tard.

---

## 2. Disc

**URL** : https://help.procreate.com/procreate/handbook/colors/colors-disc — pas de redirection.

### Résumé
Roue à **double anneau** : anneau externe **Teinte (Hue)**, disque interne **Saturation/Luminosité**, avec zoom et snapping.

### Inventaire exhaustif
- **Hue Ring (externe)** : réticule rotatif = teinte sur tout le spectre.
- **Saturation Disc (interne)** : réticule gérant saturation + luminosité — **gauche→droite = moins→plus saturé**, **bas→haut = moins→plus lumineux**.
- **Primary/Secondary** : deux carrés en haut à droite (importants pour Color Dynamics).
- **Zoom** : pincer le disque de saturation = agrandir pour un contrôle fin (reset en fermant le panneau).
- **Snapping** : double-tap le disque = valeurs pures (blanc pur, noir, gris moyen, saturations précises) sans saisie numérique.
- Ouverture : tap Active Color ; déplacer les réticules par glisser ; tap hors panneau = fermer.

### Descriptions des illustrations
Design minimal, images de gestes pinch-open et 1 doigt.

### Pour Encre Infinie
- **Roue Hue + disque Sat/Bright** **[DIRECT]** — sélecteur canonique (déjà en place probablement) ; valider les axes (H sur l'anneau, S horizontal, B vertical).
- **Zoom par pincement du disque** **[ADAPTÉ]** — utile tactile, optionnel desktop.
- **Snapping double-tap valeurs pures** **[DIRECT]** — petit plus ergonomique facile à ajouter.

---

## 3. Classic

**URL** : https://help.procreate.com/procreate/handbook/colors/colors-classic — pas de redirection.

### Résumé
Sélecteur traditionnel : champ rectangulaire (Saturation × Luminosité) + 3 sliders **HSB**.

### Inventaire exhaustif
- **Color Field** : rectangle, réticule/crosshair pour saturation & luminosité (contrôle 2D).
- **HSB Sliders** (sous le champ) : slider 1 = Hue, slider 2 = Saturation, slider 3 = Brightness.
- **Primary/Secondary** : deux rectangles au-dessus du champ.
- Ouverture : tap Active Color > onglet Classic ; tap hors panneau = appliquer/fermer.

### Descriptions des illustrations
Une image (JPEG) montrant la disposition ; « familier aux vétérans du digital art ».

### Pour Encre Infinie
- **Champ carré SB + 3 sliders HSB** **[DIRECT]** — deuxième mode de sélection classique, simple à offrir en complément du disque.

---

## 4. Harmony

**URL** : https://help.procreate.com/procreate/handbook/colors/colors-harmony — pas de redirection.

### Résumé
Outil de théorie des couleurs générant des schémas automatiques à partir d'une couleur, via 5 modes harmoniques et des réticules liés.

### Inventaire exhaustif
- **Roue Hue/Saturation combinée** : bord = saturation max, centre = désaturé ; **slider de luminosité** dessous.
- **Réticules** liés : primaire + secondaires bougent ensemble selon le mode.

**5 modes**
1. **Complementary** (défaut) : 2 réticules opposés = contraste max (chaud/froid).
2. **Split Complementary** : 3 réticules en triangle serré = contraste plus équilibré, « plus doux pour l'œil ».
3. **Analogous** : 3 réticules voisins = palette homogène chaude ou froide, sans tension.
4. **Triadic** : 3 réticules en triangle équilatéral = résultat « vibrant et punchy », à équilibrer.
5. **Tetradic** : 4 réticules en carré = combinaison agressive très saturée, à manier finement.

Workflow : Active Color > onglet Harmony > choisir le mode > taper un réticule pour peindre / construire une palette. Préférences persistantes.

### Descriptions des illustrations
Diagrammes avec marqueurs numérotés, icônes de mains, esthétique minimaliste haute-contraste.

### Pour Encre Infinie
- **Harmony (5 modes)** **[DIRECT]** — pur calcul géométrique sur la roue HSL/HSV (rotations de teinte de 180°, ±30°, 120°, 90°). Feature différenciante et **peu coûteuse** à coder. Bonne candidate pour une prochaine vague.

---

## 5. Value

**URL** : https://help.procreate.com/procreate/handbook/colors/colors-value — pas de redirection.

### Résumé
Sélection **précise** par sliders numériques HSB, RGB et champ hexadécimal.

### Inventaire exhaustif
- **HSB** : Hue = roue déroulée **0–360°** (rouge aux deux bouts, précision 1 décimale) ; Saturation **0–100%** (0 = gris/noir/blanc, 100 = vif) ; Brightness **0–100%** (0 = noir pur, 100 = plus clair).
- **RGB** : 3 sliders **0–255** (>16 M de couleurs ; tous à 0 = noir, tous à 255 = blanc).
- **Hex** : code web 6 caractères, saisie directe, tous les sliders se synchronisent ; copier/coller par tap-and-hold.
- **Saisie** : sliders, champs numériques, ou Scribble (Pencil).
- **Primary/Secondary** : rectangles en haut à droite.

### Descriptions des illustrations
Panneau de sliders numériques ; peu de détail visuel textuel.

### Pour Encre Infinie
- **Sliders H(0–360)/S(0–100)/B(0–100), RGB(0–255), champ Hex** **[DIRECT]** — indispensable pour la précision ; l'hex avec sync bidirectionnelle est facile en JS. À aligner avec le sélecteur existant.

---

## 6. Palettes

**URL** : https://help.procreate.com/procreate/handbook/colors/colors-palettes — pas de redirection.

### Résumé
Gestion de swatches (couleurs sauvegardées) et palettes (groupes), en vues Compact/Cards, avec création depuis caméra/fichier/photos, import/export (.swatches, .ASE, .ACO) et partage.

### Inventaire exhaustif

**Concepts** : **swatch** = couleur sauvegardée ; **palette** = groupe de swatches, dispo sur toute œuvre.

**Vues**
- **Compact** (défaut) : petits carrés, rangées de 10 ; voir plus de palettes.
- **Cards** : grands carrés, rangées de 3 ; **nom approximatif** de la couleur (ex. « Blue Green »), renommable (hex exact sur iPadOS < 14).
- Palette active = **coche dans un rond bleu** à côté du nom.

**Gestion des swatches**
- Créer : taper un espace vide de la palette par défaut = sauvegarder la couleur courante.
- Utiliser : taper une swatch = couleur active.
- Réordonner : appui long + glisser.
- Supprimer : appui long > Delete.
- **SwatchDrop** : glisser une swatch sur l'artwork = remplissage.
- Set current color : appui long > « Set current color ».

**Gestion des palettes**
- Créer : onglet Palettes > `+` (haut droite) ; défaut « Untitled », renommable.
- **Set as active** : `…` (trois points) > « Set as active ».
- Réordonner : appui long titre + glisser.
- Duplicate : `…` > Duplicate.
- Delete : `…` > Delete + confirmation.

**Capture de palette**
- **From Camera** : `+` > New from Camera ; mode **Visual** (couleurs devant la zone palette, nuances subtiles) ou **Indexed** (tout l'écran, contraste large) ; bouton shutter ; défaut « Color palette ».
- **From File** : `+` > New from File ; .JPG/.PNG > palette auto (« Palette from image »).
- **From Photos** : `+` > New from Photos ; photo > palette auto.

**Import/Export**
- Import drag-and-drop de fichiers **.swatches** dans l'onglet.
- Adobe : import **.ASE** (Adobe Swatch Exchange) et **.ACO** (Adobe Color) via `+` > New from File.
- Export drag-and-drop : appui long palette + glisser = fichier **.swatches** (multi-sélection possible).
- Share : `…` > Share (options iOS).

### Descriptions des illustrations
Grilles de swatches ; listes de palettes avec menu trois-points ; interface caméra (Cancel / Shutter / Visual-Indexed) ; icônes de mains.

### Pour Encre Infinie
- **Palettes + swatches, vues Compact/Cards, noms de couleurs** **[DIRECT]** — modèle complet ; les **Color Cards** (nom + gros carré) sont aussi une aide accessibilité.
- **Créer/renommer/réordonner/dupliquer/supprimer** **[DIRECT]** — CRUD web standard.
- **Palette depuis fichier/photo (extraction de couleurs)** **[ADAPTÉ]** — extraction de couleurs dominantes d'une image en JS (canvas + quantization). Feature sympa, moyen terme.
- **Palette depuis caméra** **[ADAPTÉ]** — `getUserMedia` possible sur le web (Visual/Indexed = deux stratégies d'échantillonnage). Optionnel.
- **Import/export .swatches / .ASE / .ACO** **[ADAPTÉ]** — parsing de formats ; interop appréciée, non prioritaire.

---

## 7. Profiles

**URL** : https://help.procreate.com/procreate/handbook/colors/colors-profiles — pas de redirection.

### Résumé
Profils colorimétriques pour un rendu optimal écran ou impression, choisis à la création du canvas ; RGB vs CMYK irréversible une fois posé.

### Inventaire exhaustif
- **RGB** (écran) : **5 options** — **Display P3** (verts/rouges/oranges sur-saturés, appareils compatibles) + **4 profils sRGB** ; couleur = combinaison rouge/vert/bleu.
- **CMYK** (impression) : plusieurs profils standard basés sur des réglages d'imprimante courants ; couleur = cyan/magenta/jaune/noir.
- **Choix** : à la création (Gallery `+` > bouton de customisation rectangle-plus).
- **Limite** : une fois RGB ou CMYK défini, **impossible de changer d'espace** ; on peut changer de profil **dans le même espace** via Actions > Canvas > Canvas Information > Color Profile.
- **Custom** : import de profils téléchargés/créés.

### Descriptions des illustrations
Images placeholder (JPEG data-URI) et icônes de mains ; esthétique doc épurée.

### Pour Encre Infinie
- **sRGB par défaut** **[DIRECT]** — le web est nativement sRGB ; suffisant pour la v1.
- **Display P3 / wide gamut** **[ADAPTÉ]** — CSS Color 4 (`color(display-p3 …)`) et canvas `colorSpace: 'display-p3'` existent ; bonus pour écrans compatibles.
- **CMYK** **[DIFFICILE]** — pas de support natif fiable sur le web ; réservé à un éventuel pipeline d'export print (conversion approximative). Hors scope v1.
- **Profils custom (ICC)** **[DIFFICILE]** — non prioritaire.

---

## Notes UI / thème (transverse à la section)
- Panneau couleur **sombre**, texte clair, **accent bleu** ; roue en dégradé circulaire ; **cercles scindés** pour comparer nouvelle/ancienne couleur.
- **Onglets en bas** du panneau (Disc/Classic/Harmony/Value/Palettes) = navigation entre modes.
- Panneau **détachable et flottant** (Color Companion) avec poignée grise.
- Interactions par **glisser** (réticules, sliders, ColorDrop/SwatchDrop) + appui long (menus swatch/palette).
- Cohérent avec le style minimal sombre de toute l'app.

---

## Top 10 à retenir pour le clone

1. **Panneau couleur à onglets** en bas : Disc, Classic, Harmony, Value, Palettes — architecture à répliquer.
2. **Active Color + Primary/Secondary + History (10 couleurs) + Clear** — base du header couleur.
3. **Color Disc** : anneau Hue externe + disque Sat(horizontal)/Bright(vertical), avec **snapping double-tap** aux valeurs pures.
4. **Value précis** : HSB (0–360 / 0–100 / 0–100), RGB (0–255), **champ Hex** synchronisé bidirectionnellement.
5. **Harmony 5 modes** (Complementary, Split, Analogous, Triadic, Tetradic) — pur calcul géométrique, différenciant et peu coûteux : bonne prochaine vague.
6. **Palettes + swatches** (vues Compact/Cards, noms de couleurs = aussi accessibilité), CRUD complet drag-and-drop.
7. **Eyedropper (pipette)** par lecture pixel du canvas WebGL — indispensable.
8. **ColorDrop / SwatchDrop** : métaphore « glisser une couleur pour remplir une zone » (repenser en remplissage de région vectorielle plutôt qu'en flood pixel).
9. **Color Companion détachable/flottant** — panneau draggable, confort desktop.
10. **sRGB par défaut**, Display P3 en option (CSS Color 4 / canvas P3) ; **CMYK hors scope web**.
