# Procreate Handbook — Adjustments

> Section « Adjustments » (icône **baguette magique**) : effets image « pro » et corrections colorimétriques « de niveau industriel ».
> Sidebar : Overview, Interface & Gestures, Color Adjustments, Blur, Noise, Sharpen, Bloom, Glitch, Halftone, Chromatic Aberration, Liquify, Clone.
> **Note redirections/URLs** : la plupart en `adjustments/adjustments-xxx`, mais **Bloom** → `adjustments/bloom`, **Halftone** → `adjustments/halftone`, **Chromatic Aberration** → `adjustments/chromatic-aberration` (sans préfixe `adjustments-`).
> **Point clé pour Encre Infinie** : ces effets supposent presque tous un **raster** (manipulation de pixels). Notre moteur étant vectoriel, ils exigent une rastérisation du calque (ou un pipeline WebGL de post-traitement). À évaluer sérieusement — voir section dédiée en bas.

---

## 1. Overview

- **URL** : https://help.procreate.com/procreate/handbook/adjustments
### Résumé
Deux familles : **corrections couleur** (Hue/Saturation/Brightness, Color Balance, Curves + histogramme, Gradient Map/Recolor) et **filtres** (Gaussian/Motion/Perspective Blur, Noise, Sharpen, Bloom, Glitch, Halftone, Chromatic Aberration, Liquify, Clone).

---

## 2. Interface & Gestures

- **URL** : https://help.procreate.com/procreate/handbook/adjustments/adjustments-interface
### Résumé
Menu baguette magique divisé en deux : 4 outils couleur (haut) + 11 filtres (bas). Deux modes d'application (calque entier vs pinceau/Pencil), ajustement par glissé de doigt avec % affiché, menu d'actions au tap.

### Inventaire exhaustif
- **Accès** : icône baguette magique dans la barre du haut.
- **Deux modes d'application** :
  - **Layer** : affecte tout le calque/l'image uniformément.
  - **Pencil (filtre au pinceau)** : application locale à l'Apple Pencil ; **icône sparkle** sur la brosse en mode Pencil.
  - Bascule via un **menu déroulant à côté du % dans la barre du haut**.
  - Exceptions : **Liquify et Clone** fonctionnent **uniquement en mode Layer**.
- **Ajustement par geste** : glisser le doigt **gauche/droite** sur le canvas pour modifier la valeur ; **% affiché** en haut. Vaut pour blur, sharpen, noise, etc.
- **Ajustements positionnels** : certains outils (ex. Perspective Blur) demandent de glisser un **disque** pour placer un centre, plus des gestes pour le rayon/la direction.
- **Menu Adjustment Actions** (tap sur le canvas) : **Preview** (on/off), **Apply**, **Reset**, **Undo**, **Cancel**. Il faut **Apply** pour valider avant de quitter.

### Images / illustrations
Panneaux avec sliders (Hue/Saturation/Brightness), graphes de courbes avec histogrammes ; icônes de gestes un doigt.

---

## 3. Color Adjustments

- **URL** : https://help.procreate.com/procreate/handbook/adjustments/adjustments-color
### Résumé
Cinq outils : HSB, Color Balance, Curves, Gradient Map, Recolor.

### Inventaire exhaustif
**Hue, Saturation, Brightness (HSB)** — 3 sliders : Hue (décale la teinte sur le spectre) ; Saturation (gris désaturé à gauche → vif à droite) ; Brightness (clair/sombre global). *Pas de plages numériques précisées.*

**Color Balance** :
- 3 sliders appariés : **Red↔Cyan, Green↔Magenta, Blue↔Yellow** (droite = +R/G/B, gauche = complémentaire).
- Boutons de plage tonale : **Shadows** (zones sombres), **Midtones** (défaut, ajustement homogène), **Highlights** (zones claires).

**Curves** :
- Graphe linéaire des valeurs tonales, à courber pour ajuster couleur/contraste.
- **Histogramme** : distribution R/G/B ; canaux superposés affichés en couleurs (violet = bleu+rouge, blanc = les trois).
- **Nœuds** : jusqu'à **11 points** éditables ; tirer haut = clair, bas = sombre, gauche/droite = contraste ; supprimer par tap → « Delete ».
- **Channels** : défaut = tous (gamma) ; taper Red/Green/Blue pour isoler un canal.

**Gradient Map** :
- Analyse highlights/midtones/shadows et les remplace par les couleurs d'un dégradé.
- **8 presets** : Mystic, Breeze, Instant, Venice, Blaze, Neon, Noir, Mocha.
- Dégradé personnalisé : « + » ou éditer ; gauche = shadows, droite = highlights ; Color Points : taper un point pour changer sa couleur, taper le dégradé pour ajouter un point (**max 12**), touch-hold pour supprimer.

**Recolor** : (mentionné dans l'overview) remplace/réattribue les couleurs. *(Détails non développés sur cette page.)*

**Valider** : retaper l'icône Adjustments (commit + quitter) ou taper le canvas → menu « Adjustment Actions » → **Apply** (reste dans l'outil).

### Images / illustrations
Sliders HSB ; sliders appariés Color Balance + boutons Shadows/Midtones/Highlights ; graphe Curves avec histogramme RGB ; dégradés Gradient Map avec Color Points.

---

## 4. Blur

- **URL** : https://help.procreate.com/procreate/handbook/adjustments/adjustments-blur
### Résumé
Trois flous : Gaussian, Motion, Perspective (avec modes Positional/Directional). Barre bleue « Slide to adjust » au sommet, débutant à **0%**. **Aucun blur ne fonctionne en 3D Painting.**

### Inventaire exhaustif
- **Gaussian Blur** : flou doux « hors focus » uniforme sur le calque ; glisser droite = +, gauche = − ; contrôles undo/redo/reset/cancel.
- **Motion Blur** : flou directionnel « de vitesse » ; glisser dans **n'importe quelle direction** (dont diagonale) définit intensité **et** direction ; % à 0 au départ.
- **Perspective Blur** : flou radial « zoom/blast » ; **disque** central marquant l'origine (repositionnable) ; glisser à droite du disque = +, gauche = −.
  - **Positional** : rayonne dans **toutes les directions** depuis le disque.
  - **Directional** : disque agrandi avec **flèche** de direction (rotation ajustable).
- Valider : retaper l'icône ou Adjustment Actions.

### Images / illustrations
Barre bleue « Slide to adjust » à 0% ; disque + flèche du Perspective Blur.

---

## 5. Noise

- **URL** : https://help.procreate.com/procreate/handbook/adjustments/adjustments-noise
### Résumé
Ajoute du grain procédural (esthétique vintage). Slider d'intensité + 3 modes + 3 sliders (Scale/Octaves/Turbulence) + 4 boutons de canal couleur.

### Inventaire exhaustif
- **Intensité** : glisser gauche/droite ; % en haut (0% au départ, droite = +).
- **Modes** : **Clouds** (grain grossier, nuageux à grande échelle) ; **Billows** (comme Clouds mais plus fin/texturé) ; **Ridges** (très détaillé, façon reflets sur l'eau).
- **Sliders** : **Scale** (taille du grain) ; **Octaves** (complexité/couches de détail) ; **Turbulence** (déforme/tord le motif).
- **Canaux (4 boutons)** : **Single** (N&B monochrome) ; **Multi** (multicolore) ; **Additive** (toggle transparence : activé = bruit semi-transparent, désactivé = opaque, masque le dessous à 100%).
- Valider : retaper l'icône ou Adjustment Actions → Apply.

### Images / illustrations
Comparatif Clouds/Billows/Ridges ; sliders Scale/Octaves/Turbulence ; boutons Single/Multi/Additive.

---

## 6. Sharpen

- **URL** : https://help.procreate.com/procreate/handbook/adjustments/adjustments-sharpen
### Résumé
Renforce les détails (transitions dures clair/sombre) via un seul slider **0–100%**.

### Inventaire exhaustif
- **Slider** : **0% → 100%** (0 au départ) ; glisser droite = +, gauche = − ; barre bleue « Slide to adjust ».
- **Accès** : Adjustments → Sharpen ; ajustement par glissé horizontal ; tap canvas = Adjustment Actions.
- **Valider** : retaper l'icône ou Apply.
- *La page ne distingue pas explicitement Layer vs Pencil (mais l'interface générale le permet).*

### Images / illustrations
Interface d'ajustement (barre bleue).

---

## 7. Bloom

- **URL** : https://help.procreate.com/procreate/handbook/adjustments/bloom
### Résumé
Lueurs atmosphériques / éclairage réaliste. Slider principal + 3 sous-réglages : Transition, Size, Burn.

### Inventaire exhaustif
- **Accès** : Adjustments → Bloom.
- **Slider principal** : % en haut (0% au départ) ; droite = +, gauche = − ; **% bas = seules les zones claires**, **% élevé = la lueur s'étend aux tons sombres**.
- **Transition** : contrôle quels tons reçoivent le Bloom ; à **0% = tous les tons**, vers la droite = réduit le Bloom sur les tons sombres/moyens (effet plus sélectif).
- **Size** : taille et flou des bords du Bloom (étalement/douceur de la lueur).
- **Burn** : intensité du Bloom.
- **Valider** : retaper l'icône ou Apply.

### Images / illustrations
Captures annotées des positions de slider ; icône main un doigt.

---

## 8. Glitch

- **URL** : https://help.procreate.com/procreate/handbook/adjustments/adjustments-glitch
### Résumé
Effets de corruption/style. **4 types** (Artifact, Wave, Signal, Diverge), chacun avec ses paramètres + un Zoom commun. Slider global **0–100%**.

### Inventaire exhaustif
- **Artifact** : corruption numérique — lignes horizontales éparses + blocs décalés ; subtil = bruit léger, extrême = « tempête de neige » de blocs. Paramètres : **Amount** (blocs décalés), **Block Size**, **Zoom**.
- **Wave** : désalignement de signal analogique — vagues distordues ; léger = décalage horizontal, max = lignes de balayage (scan lines). Paramètres : **Amplitude** (décalage horizontal), **Frequency** (décalage vertical), **Zoom**.
- **Signal** : interférence analogique — lignes horizontales connectées + blocs épars + léger offset ; extrême = scan lines + blocs mono/colorés. Paramètres : **Amount** (lignes horizontales), **Block Size**, **Zoom**.
- **Diverge** : artefact numérique + aberration chromatique — lignes décalées + séparation de couleur ; extrême = séparation dramatique + gros blocs. Paramètres : **Red Shift** (plan RGB diagonal), **Green Shift** (plan diagonal + offset blocs/lignes), **Blue Shift** (plan RGB vertical), **Zoom**.
- **Interface** : slider global % (0–100), sliders de paramètre (None → Max), preview live, double commit (icône ou Adjustment Actions).

### Images / illustrations
Comparatifs des 4 types à intensité croissante ; sliders de paramètres.

---

## 9. Halftone

- **URL** : https://help.procreate.com/procreate/handbook/adjustments/halftone
### Résumé
Effet d'impression rétro (trame de points). 3 modes : Full Color, Screen Print, Newspaper. Slider = taille de trame.

### Inventaire exhaustif
- **Modes** : **Full Color** (trame couleur, fond aux couleurs d'origine, façon magazine) ; **Screen Print** (trame couleur, blanc traversant le fond, façon sérigraphie) ; **Newspaper** (trame en niveaux de gris, façon journal).
- **Contrôle** : glisser gauche/droite = taille de la trame (« Halftone screen », taille/position des points) en % ; 0% au départ, droite = points plus gros/motif plus marqué.
- **UI** : icône Adjustments pour entrer ; tap canvas = Adjustment Actions ; **Apply** pour valider en restant dans le mode.
- **Note** : c'est un effet **numérique** ; pour une vraie sérigraphie, laisser l'imprimeur gérer le halftone physique.

### Images / illustrations
Comparatif Full Color / Screen Print / Newspaper ; barre de % de taille de trame.

---

## 10. Chromatic Aberration

- **URL** : https://help.procreate.com/procreate/handbook/adjustments/chromatic-aberration
### Résumé
Décale les plans **rouge et bleu** du RGB façon aberration d'objectif. 2 modes : Perspective (radial, point focal) et Displace (uniforme, directionnel).

### Inventaire exhaustif
- **Perspective** :
  - **Focal Point** : point blanc déplaçable (centré au départ, plaçable même hors canvas) = origine de l'effet radial.
  - **Amount** : slider haut de canvas **0–100%** (glissé horizontal).
  - **Transition** : douceur des bords (0% = doux/subtil, 100% = bords durs/définis).
  - **Fall off** : distance radiale avant application (0% = immédiat, 100% = zone claire de délai avant l'effet).
- **Displace** : effet uniforme sans point focal ; **glisser** = distance **et** direction de séparation rouge/bleu ; **Blur** slider (0–100%, douceur) ; **Transparency** slider (0–100%, opacité de l'effet).
- **UI** : cercle ombré = point focal (Perspective) ; barre « Chromatic Aberration » avec %.
- **Valider** : retaper l'icône ou Apply.

### Images / illustrations
Cercle du point focal ; halos rouge/bleu ; sliders Transition/Fall off (Perspective) et Blur/Transparency (Displace).

---

## 11. Liquify

- **URL** : https://help.procreate.com/procreate/handbook/adjustments/adjustments-liquify
### Résumé
Déforme les pixels « de six façons » façon pinceau (doigt/Pencil). **Layer only. Pas en 3D Painting.**

### Inventaire exhaustif
- **6 modes** : **Push** (smudge puissant, pousse dans le sens du trait) ; **Twirl** (droite/gauche, tord autour du trait ; Apple Pencil Pro = barrel roll) ; **Pinch** (attire les pixels vers le trait) ; **Expand** (repousse vers l'extérieur, effet ballon) ; **Crystals** (disperse en éclats nets) ; **Edge** (attire vers une ligne, replie deux moitiés).
- **Reconstruct** : mode spécial restaurant l'œuvre d'origine sous les effets ; peindre pour annuler sélectivement les zones sur-liquifiées.
- **Sliders** : **Size** (diamètre du pinceau) ; **Pressure** (intensité max à pleine pression Pencil) ; **Distortion** (variations chaotiques/irrégulières) ; **Momentum** (l'effet continue après le trait, effet de dépassement).
- **UI** : bouton de mode (bas gauche, défaut Push) ; le doigt applique toujours la pression max, le Pencil la module ; **Adjust** (slider Amount pour réduire l'effet a posteriori) ; **Reset** (annule en restant dans Liquify) ; commit en retapant l'icône.

### Images / illustrations
Placeholders + icône main un doigt ; démonstrations des 6 modes.

---

## 12. Clone

- **URL** : https://help.procreate.com/procreate/handbook/adjustments/adjustments-clone
### Résumé
Peint une partie de l'image sur une autre (duplication naturelle) via un **disque source**. **Pas en 3D Painting.**

### Inventaire exhaustif
- **Fonctionnement** : glisser le **disque** sur la zone à cloner, puis peindre ailleurs ; le contenu sous le disque se clone là où on peint.
- **Verrouillage de la source** : le disque se déplace automatiquement pendant le clonage ; **press-and-hold** pour le verrouiller (le disque pulse, « Clone lock » en notification) ; re-press-and-hold pour déverrouiller.
- **Brosses** : n'importe quelle brosse Procreate sert de brosse de clonage.
- **Sliders (sidebar)** : slider **haut** = taille de la zone peinte (destination) ; slider **bas** = force/intensité du clonage.
- **Valider** : retaper l'icône Adjustments.

### Images / illustrations
Disque source déplaçable + notification « Clone lock » ; sliders latéraux taille/force.

---

## Notes UI / thème (Adjustments)
- **Barre de valeur bleue** « Slide to adjust » en haut avec **% en direct** — pattern d'interaction unifié (glisser sur le canvas plutôt qu'un slider dédié).
- Menu en deux moitiés : **couleur** (haut) / **filtres** (bas).
- **Mode Pencil** signalé par une **icône sparkle** sur la brosse — feedback d'état élégant.
- Menu **Adjustment Actions** contextuel (tap canvas) : Preview / Apply / Reset / Undo / Cancel — workflow non-destructif jusqu'au commit.
- Beaucoup d'outils reposent sur un **disque/point manipulable** (Perspective Blur, Chromatic Aberration focal, Clone source) : composant réutilisable.

---

## Pour Encre Infinie — les Adjustments supposent du raster (à évaluer)

**Constat central** : notre moteur est **vectoriel (rubans WebGL)**. Or **tous ces effets manipulent des pixels**. Deux stratégies possibles :
1. **Rastériser le calque à la demande** (render-to-texture WebGL) → appliquer l'effet en shader → le calque devient un bitmap (perte du vectoriel sur ce calque). Simple conceptuellement, mais **destructif**.
2. **Pipeline de post-traitement GPU non-destructif** : garder le vectoriel, appliquer les effets comme **passes de shader** au rendu (framebuffer → fragment shaders). Plus ambitieux mais préserve l'édition. C'est la voie « pro ».

Comme notre moteur est **déjà WebGL**, la plupart de ces effets sont en réalité des **fragment shaders classiques** — donc **très faisables** techniquement, mais uniquement sur un **rendu rasterisé** du calque.

| Effet | Faisabilité web (WebGL) | Commentaire |
|---|---|---|
| HSB, Color Balance, Curves, Gradient Map | **Adapté** — shaders couleur triviaux (LUT/courbes) ; s'appliquent même en post-traitement sans rastériser destructivement | **Priorité haute**, bon ROI |
| Gaussian / Motion / Perspective Blur | **Adapté** — flous en shader (séparable, directionnel, radial) | Élevé |
| Sharpen | **Adapté** — kernel de convolution | Moyen |
| Noise | **Adapté** — bruit procédural (Perlin/simplex) en shader | Moyen |
| Bloom | **Adapté** — threshold + blur + additive, pipeline bloom standard | Élevé (effet « waouh ») |
| Chromatic Aberration | **Adapté** — décalage des canaux R/B en shader | Élevé (peu coûteux, très visuel) |
| Glitch | **Adapté** — offsets/scanlines procéduraux en shader | Moyen (stylé) |
| Halftone | **Adapté** — trame de points en shader | Moyen |
| Liquify | **Difficile** — nécessite un **champ de déplacement** (displacement map) mis à jour au pinceau + Reconstruct ; sur vectoriel il faudrait warper une texture rasterisée | Moyen (coûteux) |
| Clone | **Difficile** — échantillonnage source→destination au pinceau ; suppose un buffer raster du calque | Moyen |
| Mode Pencil (application locale) | **Adapté** — masque de pinceau modulant l'effet | Élevé (différenciant) |
| Disque/point manipulable (focal, source) | **Direct** — composant UI réutilisable | Moyen |

**Recommandation** : commencer par les **corrections couleur** (HSB/Curves/Gradient Map) et **Chromatic Aberration/Bloom/Blur** — ce sont des shaders simples à fort impact visuel, applicables en **post-traitement non-destructif** sans casser le vectoriel. Reporter **Liquify** et **Clone** (nécessitent un pipeline raster + displacement/échantillonnage au pinceau). Adopter le pattern d'UX **« glisser sur le canvas = ajuster, % en direct »** + menu Preview/Apply/Reset/Cancel.

---

## Top 10 à retenir pour le clone
1. **Effets = fragment shaders WebGL** : notre moteur étant déjà WebGL, l'implémentation passe par des passes de post-traitement — mais seulement sur un **rendu rasterisé** du calque.
2. **Prioriser les corrections couleur** (HSB, Color Balance, **Curves + histogramme**, **Gradient Map** avec presets) : shaders simples, applicables **non-destructivement**.
3. **Pattern d'interaction unifié** : glisser le doigt sur le canvas modifie la valeur, avec **% affiché en direct** dans une barre bleue « Slide to adjust ».
4. **Menu Adjustment Actions** (Preview / Apply / Reset / Undo / Cancel) = workflow **non-destructif jusqu'au commit** — à reproduire.
5. **Deux modes d'application** : calque entier vs **pinceau local (Pencil)** avec **icône sparkle** d'état — grand différenciateur.
6. **Bloom** (Transition/Size/Burn) et **Chromatic Aberration** (focal point, Amount/Transition/Fall off) : peu coûteux, très « waouh ».
7. **Blur trio** : Gaussian (uniforme), Motion (directionnel par glissé), Perspective (radial avec disque + modes Positional/Directional).
8. **Composant « disque/point manipulable »** réutilisable (point focal du blur/aberration, source du Clone).
9. **Glitch** (Artifact/Wave/Signal/Diverge) et **Halftone** (Full Color/Screen Print/Newspaper) : effets stylés procéduraux, bons pour se démarquer.
10. **Liquify** (6 modes + Reconstruct, Size/Pressure/Distortion/Momentum) et **Clone** (disque source verrouillable, brosse au choix) : puissants mais **coûteux** (displacement map / échantillonnage raster) — à planifier en phase ultérieure.
