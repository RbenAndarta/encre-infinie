# Procreate Handbook — Section CALQUES (Layers)

Analyse exhaustive pour préparer le clone web « Encre Infinie ».
Source : https://help.procreate.com/procreate/handbook/layers/

Légende : **[DIRECT]** · **[ADAPTÉ]** · **[DIFFICILE]**

---

## 1. Vue d'ensemble (Overview)

- **URL** : https://help.procreate.com/procreate/handbook/layers
- **Résumé** : Empiler des éléments d'image permet de « peindre des objets qui se chevauchent sans altérer le travail déjà fait ». Liberté : déplacer, éditer, recolorer, supprimer.
- **Sous-sections & URLs exactes** :
  - Overview : `/layers`
  - Interface : `/layers/layers-interface`
  - Create : `/layers/layers-create`
  - Organize : `/layers/layers-organize`
  - Options : `/layers/layers-options`
  - Blend Modes : `/layers/layers-blend`
  - Mask : `/layers/layers-mask`
  - Share : `/layers/layers-share`
- **Pour Encre Infinie** : **[DIRECT]** Le système de calques est un pilier ; à implémenter comme pile de calques vectoriels (chaque calque = liste de traits/rubans + propriétés).

---

## 2. Interface

- **URL** : https://help.procreate.com/procreate/handbook/layers/layers-interface
- **Résumé** : Le panneau Layers centralise la gestion des calques.

### Composants du panneau
- **Bouton Layers** (icône deux carrés superposés) dans la barre de menu (haut droite) : ouvre le panneau.
- **Bouton Créer un calque** : « + » en haut à droite.
- **Vignette (thumbnail)** : prévisu du contenu de chaque calque.
- **Nom de calque** : label personnalisable.
- **Indicateur de calque sélectionné** : le calque actif surligné en **bleu**.
- **Case de visibilité (checkbox)** : on/off. Press-and-hold = **Solo visibility** (isole un calque en prévisu).
- **Toggle Blend Mode** : lettre/symbole (« N » = Normal) ouvrant les modes de fusion.
- **Background Color Layer** : calque de fond intégré ; le masquer = transparence (export PNG).

### Menu Layers (taper le texte « Layers »)
Opérations en lot :
- **Select All / Deselect All**.
- **Group** (préserve l'ordre).
- **Merge** (aplatit du haut vers le bas).
- **Share** (export des calques sélectionnés).
- **Duplicate** (copie au-dessus de l'original).
- **Delete** (permanent, sauf Undo).

### Menu Layer Options
- Double-taper un calque sélectionné = Layer Options (interactions individuelles).

### Images
- Panneau annoté : bouton +, vignettes, calque bleu actif, checkbox, lettre de blend mode.

### Pour Encre Infinie
- **[DIRECT]** Panneau de calques à droite avec vignettes, +, visibilité, blend mode, sélection bleue : UX web classique (liste réordonnable).
- **[ADAPTÉ]** Vignette temps réel = re-rendu périodique du calque dans un petit canvas.

---

## 3. Créer (Create)

- **URL** : https://help.procreate.com/procreate/handbook/layers/layers-create
- **Résumé** : Placer chaque élément sur un calque distinct.

### Fonctions
- **New Layer** : bouton « + » ; le nouveau calque apparaît **au-dessus** du calque actif.
- **New Private Layer** : calque privé pour insérer références/photos **absentes** de la Gallery, du time-lapse et des exports vidéo. Fonctionne comme un calque normal mais masqué des sorties finales.
- **Background Color** : blanc par défaut ; taper le calque de fond ouvre le Color Panel ; « Done » valide.
- **Transparent Background** : décocher la visibilité du Background Color = transparence.

### Images
- Panneau Layers avec checkboxes + « + » ; Color Panel au tap sur le fond.

### Pour Encre Infinie
- **[DIRECT]** New Layer, fond de couleur, fond transparent.
- **[ADAPTÉ]** « Private Layer » (exclu des exports/time-lapse) = flag booléen par calque ; pertinent si Encre Infinie ajoute un time-lapse.

---

## 4. Organiser (Organize)

- **URL** : https://help.procreate.com/procreate/handbook/layers/layers-organize
- **Résumé** : Modèle de sélection double + opérations multi-calques.

### Sélection
- **Primary Layer** : taper un calque = actif (**bleu vif**). Seul calque affecté par dessin/peinture/gomme. Un seul à la fois.
- **Secondary Layers** : **swipe droite** sur un calque = ajout à la sélection (**bleu foncé**). Nombre illimité ; permet opérations en lot. Mais le dessin n'affecte que le Primary.

### Opérations multi-calques
- Sélection + transformation s'appliquent à tous les calques choisis.
- **Impossible** de faire des Adjustments avec plusieurs calques sélectionnés.
- Cut/copy ne visent que le Primary.

### Layer Select (geste)
- Sélectionner un calque en touchant son contenu sur le canevas (sans le panneau). Surbrillance du contenu au passage du doigt/Pencil. Calques superposés → popup de choix.
- Config : **Actions > Prefs > Gesture Controls > Layer Select** (touch et/ou Pencil).
- Apple Pencil Pro : assigner Layer Select au **squeeze** (retour haptique).

### Grouper
- Sélectionner plusieurs → chevron bleu (menu Layers) → **Group**. Groupes repliables (flèche), sélectionnables en Primary/Secondary.
- **Ungroup** : taper le nom du groupe → Ungroup.

### Déplacer calques/groupes
- **Tap-and-hold** pour « ramasser », glisser haut/bas dans l'ordre.
- Déplacer le Primary déplace aussi les Secondary.
- Glisser entre canevas ou vers la Gallery (crée un canevas aux mêmes dimensions).
- **Attention** : les calques importés ainsi = images (perdent blend modes, masques, données spécifiques).

### Lock / Duplicate / Delete (swipe droite→gauche)
- **Lock** : cadenas ; empêche l'édition accidentelle.
- **Duplicate** : reproduit masques, blend modes, artwork.
- **Delete** : permanent (annulable jusqu'à épuisement de l'historique / fermeture app).
- Note : limites de calques selon la taille du canevas ; fusionner si max atteint.

### Images
- Surbrillance Primary/Secondary, gestes de swipe, groupes avec flèches, boutons lock/duplicate/delete.

### Pour Encre Infinie
- **[DIRECT]** Réordonnancement drag, groupes, lock, duplicate, delete.
- **[ADAPTÉ]** Modèle **Primary (1) + Secondary (n)** par swipe : à cloner pour les opérations en lot ; sur web, gérer via clic + modificateur ou swipe tactile.
- **[ADAPTÉ]** « Layer Select » (toucher le canevas pour sélectionner le calque du pixel touché) = hit-test ; sur vecteur = test d'appartenance du trait sous le curseur.

---

## 5. Options (Layer Options)

- **URL** : https://help.procreate.com/procreate/handbook/layers/layers-options
- **Résumé** : Menu accessible en **tapant un calque deux fois**.

### Fonctions de base
- **Rename** : renommer (Return ou taper le canevas).
- **Select** : sélectionne le contenu selon l'**alpha/opacité** (contour animé « fourmis en marche ») ; permet feather, clear, etc.
- **Copy** : copie le calque actif vers le presse-papier (autres canevas, email, apps).
- **Fill Layer** : remplit tout le calque de la couleur (non destructif si Alpha Lock actif).
- **Clear** : vide le contenu en conservant nom, blend mode, opacité.

### Contrôles avancés
- **Alpha Lock** : restreint la peinture aux zones déjà peintes (transparent intouché). Activation : **swipe 2 doigts gauche→droite**. Idéal texture/ombrage sans déborder.
- **Mask** : masque de calque en niveaux de gris (clair révèle, sombre cache). Ajustement d'opacité non destructif.
- **Clipping Mask** : comme Alpha Lock mais **indépendant** (repositionnable, empilable au-dessus d'un même calque).
- **Drawing Assist** : cale les traits sur guides/grilles/symétrie.
- **Invert** : couleur → complémentaire.
- **Reference** : désigne un calque de référence ; les ColorDrop sur d'autres calques respectent son linework (séparer encre/couleur).
- **Merge Down** : fusionne avec le calque du dessous (permanent). Pincer haut+bas fusionne tout entre les deux.
- **Combine Down** : regroupe le calque et celui du dessous dans un **groupe** (éditables séparément).

### Images
- Gestes (tap 1 doigt, pincement, swipe 2 doigts) ; effet Alpha Lock (ombrage contenu vs. débordant).

### Pour Encre Infinie
- **[DIRECT]** Rename, Copy, Fill, Clear, Invert, Merge Down, Combine Down (groupe).
- **[ADAPTÉ]** Alpha Lock = flag qui contraint le rendu du calque à son alpha existant (compositing GL : `dst_alpha` comme masque).
- **[ADAPTÉ]** Reference + ColorDrop respectant le linework = remplissage flood-fill borné par un calque de référence (pertinent, voir moteur de remplissage).
- **[ADAPTÉ]** Select par alpha = génération d'un masque de sélection depuis l'alpha du calque.

---

## 6. Modes de fusion (Blend Modes) — PRIORITÉ MAXIMALE

- **URL** : https://help.procreate.com/procreate/handbook/layers/layers-blend
- **Résumé** : Par défaut, le contenu d'un calque est opaque. Les blend modes font interagir les couleurs de deux calques.

### Accès
- Ouvrir le panneau Layers → chaque calque affiche une **lettre** à droite (« N » = Normal).
- Taper la lettre = menu déroulant : nom du mode courant + **curseur d'opacité**. Défilement = prévisu en direct.

### Contrôle d'opacité
- Le curseur règle la transparence du calque : « pleine opacité = les objets du calque bloquent totalement ceux du dessous ». Gauche = plus transparent, droite = plus opaque.
- L'opacité affecte **tout le calque, en ignorant toute sélection**.
- **Raccourci** : tap 2 doigts sur un calque → barre bleue en haut du canevas → glisser gauche (transparent) / droite (opaque).

### Groupe ASSOMBRIR (Darken)
- **Multiply** : multiplie la luminosité de la couleur de base par la couleur de fusion → résultat plus sombre/intense. Idéal ombres, assombrir.
- **Darken** : compare base/fusion sans mélanger les pixels, garde le plus sombre. Couleurs identiques = aucun changement. *(Note : Procreate 5.4 a introduit « Shade » pour la compat inter-logiciels ; les anciens projets « Darken » sont convertis auto.)*
- **Shade** (5.4) : remplace l'ancien « Darken » pour meilleure compat multi-apps.
- **Color Burn** : imite l'outil « burn » photo argentique. Accentue le contraste base/fusion, intensifie la saturation des tons moyens, réduit les hautes lumières. Souvent plus sombre que Multiply.
- **Linear Burn** : diminue la luminosité de base selon les valeurs de fusion. Plus sombre que Multiply, moins saturé que Color Burn ; accentue le contraste des tons sombres.
- **Darker Color** : comme Darken mais évalue les canaux **RGB collectivement** (pas individuellement).

### Groupe ÉCLAIRCIR (Lighten)
- **Lighten** : compare base/fusion sans mélange, garde le plus clair. Identiques = aucun changement.
- **Screen** : éclaircissement variable selon la luminosité de fusion. Idéal éclaircir/hautes lumières.
- **Color Dodge** : outil « dodge » photo. Éclaircissement plus fort que Screen (réduit le contraste base/fusion). Tons moyens saturés, hautes lumières brûlées.
- **Add** : plus fort que Screen/Color Dodge ; examine chaque canal, augmente la luminosité selon la fusion.
- **Lighter Color** : comme Lighten mais canaux RGB collectifs.

### Groupe CONTRASTE (Contrast)
- **Overlay** : combine Multiply et Screen ; assombrit/éclaircit en décalant les tons moyens. Fusion sombre → assombrit ; claire → éclaircit.
- **Soft Light** : version douce d'Overlay ; assombrissement/éclaircissement subtil selon la luminance, sans le contraste dur.
- **Hard Light** : combine Multiply/Screen selon la luminosité de fusion. Résultat plus intense ; réduire l'opacité pour adoucir.
- **Vivid Light** : version extrême d'Overlay/Soft Light. Pixels < 50 % gris s'assombrissent, > 50 % s'éclaircissent. Très fort, souvent besoin de baisser l'opacité.
- **Linear Light** : très fort ; Dodge sur pixels clairs + Burn sur pixels sombres. Baisser l'opacité améliore.
- **Pin Light** : extrême ; Darken et Lighten simultanés → résultat par plaques, tons moyens supprimés.
- **Hard Mix** : « aplatit le détail » ; aspect posterisé super-plat, uniquement blanc/noir + primaires (rouge, vert, bleu, cyan, magenta, jaune). Opacité pour adoucir.

### Groupe DIFFÉRENCE (Difference)
- **Difference** : utilise la différence base/fusion. Blanc = inverse la base ; noir = aucun changement ; gris foncé = léger assombrissement.
- **Exclusion** : comme Difference sur noirs/blancs mais **n'assombrit pas les gris**.
- **Subtract** : assombrit drastiquement en soustrayant la luminosité. Zones claires assombries le plus ; zones déjà sombres peu changées.
- **Divide** : inverse de Subtract ; couleurs sombres → plus clair, zones déjà claires peu changées.

### Groupe COULEUR (Color)
- **Hue** : modifie la teinte en conservant la saturation d'origine (compat inter-logiciels). Changements de luminosité + légères différences notés.
- **Saturation** : conserve luminosité et teinte de base, adopte la **saturation** de la fusion.
- **Color** : conserve la luminosité de base, adopte **teinte + saturation** de la fusion. Idéal coloriser un monochrome (portrait N&B → couleur).
- **Luminosity** : conserve teinte + saturation de base, adopte la **luminosité** de la fusion.

### Images
- Diagramme du menu Blend Modes (liste défilante numérotée + position du curseur d'opacité) ; icône pointeur.

### Pour Encre Infinie — mapping WebGL
- **[DIRECT]** Normal, Multiply, Screen, Add, Darken, Lighten, Overlay, Difference : formules par pixel classiques, implémentables en shader de compositing GL ou via `blfunc` (certains) et un pass fragment (Overlay, Soft/Hard Light, etc. nécessitent un shader lisant base+fusion).
- **[ADAPTÉ]** Modes « Color » (Hue/Saturation/Color/Luminosity) : conversion RGB↔HSL/HSY dans le shader — faisable, plus coûteux.
- **[ADAPTÉ]** Opacité par calque = uniform alpha au compositing. Raccourci « 2 doigts → barre » = à remplacer par un slider/geste web.
- **Note d'implémentation** : le compositing par calque doit se faire off-screen (chaque calque rendu dans un FBO, puis composé avec la formule du blend mode et l'opacité). C'est le point d'architecture le plus important de cette section.

---

## 7. Masques (Mask)

- **URL** : https://help.procreate.com/procreate/handbook/layers/layers-mask
- **Résumé** : Verrous + deux types de masques pour l'édition non destructive.

### Verrous
- **Layer Lock** : swipe droite→gauche → Lock. Cadenas ; ni édition, ni déplacement, ni cut/paste/transform/delete.
- **Alpha Lock** : édition limitée aux pixels existants. Swipe 2 doigts gauche→droite (ou Layer Options). Vignette à fond damier. Idéal peindre dans une silhouette.

### Layer Mask (masque de calque)
- « Idéal pour l'expérimentation non destructive. »
- **Création** : taper le calque Primary → Layer Options → Mask. Le masque apparaît **au-dessus** du calque.
- **Édition** en niveaux de gris : noir cache, blanc révèle, gris = opacité partielle. Quand le masque est Primary, le color panel ignore la teinte (peinture N&B forcée).
- **Sélection** : sélectionner le masque OU le calque parent (l'autre devient Secondary auto) → transformation simultanée. Désélectionner l'un pour transformer indépendamment.
- **Déplacement** : tap-hold déplace masque + parent ensemble.
- **Suppression** : swipe gauche → Lock/Delete. Dupliquer un calque masqué copie masque + calque.

### Clipping Mask (masque d'écrêtage)
- « Contrôler la visibilité d'un calque selon le contenu d'un autre. »
- Écrête le calque actif au calque **en dessous** (forme + visibilité du parent contrôlent le clippé).
- **Création** : taper Primary → Layer Options → Clipping Mask (indisponible si calque tout en bas).
- **Différence clé vs Layer Mask** : le Clipping Mask est **indépendant** (déplaçable comme un calque normal).
- **Transformation** : transformer le parent modifie la partie visible du clippé. Adjustments (Gaussian Blur, Liquify) applicables.
- **Déplacement** : bouger un Clipping Mask change sa relation ; tout en bas = désactivé ; remettre un calque en dessous = réactivé.
- **Opérations** : Lock, Duplicate, Delete (swipe gauche). On/off via Layer Options.

### Images
- Démo niveaux de gris sur illustration d'éléphant (ombrage Alpha Lock on/off) ; icônes de tap 1 doigt.

### Pour Encre Infinie
- **[ADAPTÉ]** Layer Mask = calque de masque niveaux de gris multiplié à l'alpha du parent au compositing (texture de masque). Non destructif, aligné WebGL.
- **[ADAPTÉ]** Clipping Mask = rendre le calque clippé en le masquant par l'alpha du calque parent (`dst_alpha` du parent comme masque). Chaîne de clipping = plusieurs calques successifs.
- **[DIRECT]** Alpha Lock, Layer Lock = flags booléens.

---

## 8. Partager (Share / Export)

- **URL** : https://help.procreate.com/procreate/handbook/layers/layers-share
- **Résumé** : Exporter les calques en images individuelles, PDF multipage ou animations.

### Drag & Drop
- Glisser un calque du canevas vers autre fichier/app/iCloud/Files. Batch : ramasser un calque, taper les autres (« add to the stack »).

### Share Layers (**Actions > Share**) — 6 formats
- **PDF** : tous les calques visibles en pages séquentielles (calque du bas = page 1). Qualité : Good / Better / Best.
- **PNG Files** : export en lot, un PNG par calque, nommage séquentiel (`Masterpiece-1`, `-2`…).
- **Animated GIF** : calques → frames en boucle. Max Resolution / Web Ready. FPS réglable, dithering, palette par frame, fond transparent + alpha threshold.
- **Animated PNG** : comme GIF, meilleure qualité, support limité.
- **Animated MP4** : encodage JPEG par frame, petits fichiers, **pas de transparence**. Mêmes options qualité/vitesse.
- **Animated HEVC** : comme MP4, plus petit, **support de la transparence**.

### Notes
- Seuls les calques **visibles** sont exportés (le mode solo n'affecte pas l'export). L'ordre (bas→haut) détermine la séquence des frames/pages.

### Images
- Panneau Share Layers avec liste de formats.

### Pour Encre Infinie
- **[DIRECT]** Export PNG (calque visible → `canvas.toBlob`), PNG en lot (zip côté client).
- **[ADAPTÉ]** PDF multipage (jsPDF/pdf-lib), GIF animé (gif.js), MP4/WebM (MediaRecorder/WebCodecs). Chaque calque = une frame → aligné avec le modèle « calque = frame » d'animation.

---

## Top 10 à retenir pour le clone

1. **Compositing par calque off-screen (FBO par calque)** est l'architecture centrale : sans lui, ni blend modes, ni opacité de calque, ni masques corrects.
2. **Blend modes** : implémenter d'abord Normal, Multiply, Screen, Add, Overlay, Darken/Lighten (shaders lisant base+fusion) ; les modes Color/Hue/Sat/Lum (HSL/HSY) en second.
3. **Opacité par calque** = uniform alpha au compositing ; ignore toute sélection (comme Procreate).
4. **Modèle de sélection Primary (1) + Secondary (n)** par swipe pour les opérations en lot ; le dessin ne touche que le Primary.
5. **Groupes de calques repliables**, réordonnables, transformables en bloc.
6. **Layer Mask (niveaux de gris)** et **Clipping Mask (écrêtage par alpha du calque dessous)** = deux mécanismes de masquage non destructifs distincts à modéliser via l'alpha au compositing.
7. **Alpha Lock** (peindre uniquement sur les pixels existants) = contrainte de rendu simple mais très utilisée.
8. **Reference layer + ColorDrop borné par le linework** : remplissage flood-fill respectant un calque de référence — feature de coloriage clé.
9. **Panneau de calques** : vignette live, +, visibilité (+ solo par press-hold), lettre de blend mode, sélection bleue, rename, duplicate, delete, merge/combine down.
10. **Export « calque = frame/page »** : PNG en lot + PDF multipage + animation (GIF/MP4/HEVC) découlent naturellement de la pile de calques ; MP4 sans alpha, HEVC/GIF/PNG avec alpha.
