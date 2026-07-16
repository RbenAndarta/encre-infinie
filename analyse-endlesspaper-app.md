# Analyse exhaustive de endlesspaper.app

> Date : 2026-07-16
> Objet : recherche produit pour le clone canvas spatial web.
> Méthode : lecture WebFetch de toutes les pages du site officiel
> (accueil, Web Integration, Exhibit, User Manual v1.6.0 section par section,
> Beta). Description de COMPORTEMENTS uniquement, aucun asset ni texte
> marketing long copié ; citations courtes (≤ 15 mots) entre guillemets.
> Sources citées par page. Complété par l'analyse zoom existante
> (`analyse-zoom-endlesspaper.md`).

## Cartographie du site

Pages internes (source : nav de `index.html`) :

- `index.html` — accueil / pitch produit
- `web-integration.html` — viewer web embarquable (« WebXP »)
- `exhibit.html` — galerie d'artistes en mode exposition
- `manual.html` — manuel utilisateur complet (v1.6.0), l'essentiel du contenu
- `beta.html` — statut du programme bêta (TestFlight)
- Lien externe : App Store (app iPad payante native)

Endless Paper est une **app iPad native** (moteur Metal « Fractile », 120 fps,
Apple Pencil) — pas une app web. Le seul volet web officiel est le **viewer
WebXP** en lecture/navigation seule (voir §3). Notre clone est web-first : le
manuel décrit donc surtout le comportement cible côté édition, à réimplémenter.

---

## 1. Inventaire complet des fonctionnalités documentées

Source : `manual.html` (v1.6.0), sauf mention contraire.

### 1.1 Outils de dessin (brosses)
Quatre brosses, sélection dans la barre d'outils :

| Brosse | Comportement | Réaction pression | Tailles |
|---|---|---|---|
| **Pen** (stylo) | prise de notes, largeur de trait uniforme, réponse la plus stable | modérée (« comme un stylo bille ») | 2 (normal / titre) |
| **Paint Brush** (pinceau) | épaisseur variable, effet calligraphique | forte | curseur continu (drawer) |
| **Technical Pen** | épaisseur constante quelle que soit la pression, schémas | aucune | 13 tailles discrètes |
| **Highlighter** (surligneur) | surlignage, embouts droits ou arrondis (bouton au-dessus du sélecteur de calque) | aucune | curseur continu (drawer) |

- Entrée : stylet (Apple Pencil, Logitech Crayon) ou doigt (toggle « Use Finger
  to Draw »). Les traits s'accumulent au-dessus de l'existant.
- **Thickness Lock** (verrou d'épaisseur) : bouton du drawer ; rend l'épaisseur
  du trait **indépendante du zoom** (le trait garde sa taille écran malgré le
  zoom). Recommandé avec un bookmark comme point de référence. Point clé pour
  un canvas infini.
- **Pression → épaisseur** uniquement sur Pen et Paint Brush ; Technical Pen et
  Highlighter l'ignorent.

### 1.2 Règle / lignes droites (« modifier tool »)
- Bouton modifier : bascule en mode ligne droite (tap) ou activation temporaire
  (maintien du doigt, retour auto au relâchement).
- **Snapping** : les traits se connectent aux traits existants (toggle « Ruler
  Snap » dans les réglages).
- Configurable sur le squeeze de l'Apple Pencil Pro.

### 1.3 Gomme (Eraser)
- Taille réglable (curseur drawer, glisser haut/bas), sensible à la pression.
- **Effacement par calque** : un calque précis (bottom/lower/upper/top) ou
  « toutes les couches visibles ».
- **Effacement par niveau de zoom** — spécifique au canvas infini, 3 niveaux
  imagés : icône Saturne (zoom arrière / traits larges), icône Humain (niveau
  courant), icône Bactérie (zoom avant / traits microscopiques). Option « effacer
  sur tous les niveaux » pour désactiver le filtrage.

### 1.4 Sélection (lasso)
- **Non implémenté** dans l'app officielle. Le manuel indique priorité « haute »,
  jugé intégral au concept d'organisation spatiale, encore en développement.
- Note clone : notre PRD prévoit le lasso en v1 → on serait en avance sur EP ici.

### 1.5 Calques (Layers)
- **4 calques** : bottom, lower, upper, top (montés de 2 → 4 en v1.6.0).
- Sélection via le drawer ; renommage et visibilité (show/hide) par calque dans
  l'onglet Options. Tous visibles par défaut.
- La gomme et les images respectent l'assignation de calque.

### 1.6 Couleurs
- Palette rapide : 6 pastilles dans la barre.
- **Roue chromatique** (défaut) : 119 couleurs, rotation au doigt, haute
  visibilité en plein soleil.
- **Advanced Color Chooser** (toggle réglages) : anneau de teinte, sliders
  H/S/B, code hexadécimal (≈ 16,7 M couleurs), carrés de comparaison
  actuel/précédent.
- **Pipette (eyedropper)** : maintien du doigt sur la pastille + tap stylet sur
  la couleur cible du canvas ou d'une image importée. Configurable sur le squeeze.
- Gestion de palettes : 4 palettes par défaut (une par brosse), sauvegarde d'une
  palette 6 couleurs, réorganisation (long-press + drag), suppression (swipe),
  restauration des défauts (préserve les palettes custom).

### 1.7 Images / pictures
- **Import** : glisser-déposer depuis d'autres apps (Photos, Files, Safari,
  Google Images — source accueil) ou split-screen. Pas de vectorisation.
- Manipulation : long-press (plusieurs secondes) jusqu'à translucidité →
  déplacer ; pincer pour redimensionner (proportionnel) ; deux doigts en sens
  opposés pour tourner. Multi-sélection possible.
- **Rotation snapping** : alignement auto par multiples de 45° (toggle onglet
  Options).
- Menu d'actions (re-tap sur image active) : Duplicate, Bring to Front, Send to
  Back, Layers, Replace, Remove, Lock. Verrouillage auto après inactivité.
- **Transparency Aware Picking** (toggle) : interagir uniquement avec les zones
  non transparentes d'une image (sélection de ce qui est dessous).

### 1.8 Navigation / zoom — canvas infini
- **Gestes** : main = navigation, stylet = interaction (« Hand gestures for
  navigation; stylus actions for interaction »). Pinch-to-zoom.
- **Échelle « pratiquement infinie »** : le manuel cite un canvas utilisateur
  dépassant « 16× la distance Terre-Soleil ». Pas de limite de zoom déclarée ;
  la cohérence d'épaisseur se gère via Thickness Lock (§1.1).
- **Rotation du canvas : NON supportée** (désorientation observée en test ;
  reconsidérée à terme).
- **Sensation de zoom** (source : `analyse-zoom-endlesspaper.md`, lecture du
  viewer web) : molette/pinch consommés en `{passive:false}` + `preventDefault`
  (la page ne zoome jamais), normalisation `deltaMode` + correction par
  périphérique, facteur doux `≈ 1 − 0,0025·delta`, zoom vers le curseur, lissage
  temporel via boucle d'animation (le zoom « glisse »). ≈ 4× plus doux qu'un
  `exp(-0.01·Δ)` naïf. Repère directement exploitable pour notre moteur.

### 1.9 Bookmarks (repères spatiaux)
- « Shortcuts that take you directly to certain locations » — sauvegarde exacte
  du viewport (position + zoom), navigation instantanée.
- Création : bouton + (ou long-press de l'icône bookmark = repère anonyme rapide).
- **Dossiers de bookmarks**, imbriquables (hiérarchie multi-niveaux).
- **Dossier prédéfini verrouillé** : 🐣 Origin (tout premier emplacement),
  🏠 Session (début de session, reset à la fermeture), 🌍 Global View (vue de
  tout le canvas dessiné).
- Long-press : Rename, Copy Title, Delete, Move to Top/Bottom, **Recenter**
  (met à jour la position sans recréer), **Copy Internal Link**, **Export as PDF**.
- **Internal Links** : liens propres à l'appareil qui rouvrent le canvas à un
  bookmark précis (fonctionne uniquement sur l'appareil).
- Tri : manuel, titre, date, type.

### 1.10 Presentations
- Créées dans le menu bookmark (trois points → New Presentation), avec choix
  d'**aspect ratio** (16:9 paysage / device portrait / device paysage) qui
  définit le cadre visible par le public (annotations privées possibles hors cadre).
- Slides = bookmarks dans le dossier (ordre = ordre des bookmarks).
- Mode présentation : boutons précédent/suivant, bouton cible (revenir au dernier
  bookmark), croix pour sortir ; on peut **dessiner/annoter pendant** ; timer
  (temps écoulé ou heure du jour, pause au tap). Clicker via squeeze Pencil Pro,
  télécommande Bluetooth ou flèches clavier.

### 1.11 Exports
- **Image** : icône caméra ; outil de crop (rectangle à coins bleus + ratios
  prédéfinis) ; unités px/pouces/cm/mm ; DPI réglable ; formats **PNG / JPG /
  HEIC** ; fond couleur ou transparent (PNG/HEIC). Validation RAM : bouton grisé
  si l'appareil ne peut pas, facteur limitant surligné en rouge.
- **PDF** (depuis v1.6.0) : même outil de crop ; **Vector** (zoom quasi infini,
  « more than images ») ou **Raster** (pixellisé) ; DPI + unités ; même validation
  RAM. Zoom PDF non vraiment infini (limite en cours de travail).
- **PDF multi-pages** : long-press d'un dossier/présentation → Export as PDF ;
  chaque bookmark devient une page.
- **Archive** : bundle de tout le canvas (backup / transfert d'appareil), export
  simple ou multiple ; import via la galerie.
- **Live Broadcast** : diffusion temps réel du viewport (les spectateurs suivent
  la navigation du présentateur) ; qualité low/med/high selon la connexion ;
  lien copiable ; nécessite Internet. Outil enseignant/présentateur.
- Pas d'export vidéo natif documenté (le manuel parle d'enregistrement d'écran
  iOS + Touch Hotspots, cf. §1.13).

### 1.12 Canvas Gallery & archives
- Multi-canvas (logo vert en haut à droite) : new / import archive / select.
- Long-press miniature : Rename, Copy, Duplicate, Export as Archive, Delete.
- **Revisions** : canvas liés par un ancêtre commun, regroupés, révision active
  marquée d'une étoile.
- Vues grille/liste, taille de miniature, tris (nom, création, import,
  modification, taille, révisions).

### 1.13 Réglages, personnalisation, raccourcis
- **Thèmes de canvas** (6) : Whiteboard, Carbon, Chill, Warm, Chalkboard,
  Blueprint + Custom (couleur hexa). Le thème change fond et palettes par défaut,
  pas les traits existants.
- **Dark mode** : Follow System / Always Light / Always Dark.
- **Adaptive Bullets** : grille façon bullet-journal, espacement + taille réglables.
- **Toolbar** : taille (slider), plein écran au masquage, mode gaucher
  (Left-Handed) qui déplace toute l'UI.
- **Actions Apple Pencil** : squeeze (Pencil Pro) et double-tap (Gen 2+)
  configurables (previous tool / eraser / modifier / undo / redo / eyedropper /
  off / clicker de présentation).
- **Touch Hotspots** : points gris sur les doigts pendant l'enregistrement d'écran
  (pédagogie), désactivables.
- **Onglet Information** : taille données/assets, « ink samples » (nb de points),
  équivalence surface (m², feuilles A4…), version/build, copie diagnostic.

**Raccourcis / gestes multi-touch clés :**
- **2 doigts double-tap = undo**, **3 doigts double-tap = redo** (session
  uniquement, reset à la fermeture).
- **Undo/redo illimité** dans la session.
- Maintien du bouton modifier = ligne droite temporaire.
- Long-press icône bookmark = repère rapide anonyme.
- Swipe gauche = masquer la barre (plein écran) ; swipe droit depuis le bord
  gauche = la révéler ; swipe droit sur la barre visible = drawer étendu.
- **Pas de saisie de texte** (workaround : capturer du texte en image).
- **Apple Pencil hover** (iPads compatibles) : prévisualisation du trait.

---

## 2. Détail du manuel section par section

Le manuel compte 14 sections + FAQ. Comportements précis déjà couverts en §1 ;
synthèse par section pour référence de navigation :

1. **What's New (v1.6.0)** : PDF export ; export PDF multi-pages depuis dossiers ;
   calques 2 → 4 ; renommage de calque ; réglages Pencil Pro (double-tap/squeeze).
2. **Introduction** : philosophie sans distraction ; actions destructrices en
   orange/rouge ; 6 zones d'interface (Bookmarks, Undo/Redo, Export, Settings,
   Gallery, Toolbar).
3. **Brushes** : cf. §1.1–1.2 + Thickness Lock + calques.
4. **Eraser** : cf. §1.3 (par calque, par niveau de zoom).
5. **Colors** : cf. §1.6 (roue 119, advanced H/S/B/hex, pipette, palettes).
6. **Pictures** : cf. §1.7 (import, transform, menu, rotation/transparency snap).
7. **Bookmark Menu** : cf. §1.9 (bookmarks, dossiers, prédéfinis, internal links,
   export PDF).
8. **Canvas Gallery** : cf. §1.12 (multi-canvas, révisions, archives).
9. **Sharing** : cf. §1.11 (image, PDF, archive, live broadcast).
10. **Presentations** : cf. §1.10 (aspect ratio, mode présentation, timer).
11. **Customization** : cf. §1.13 (bullets, 6 thèmes, dark mode).
12. **Settings** : onglets Options / Information ; tous les toggles.
13. **Shortcuts** : gestes undo/redo, ruler, bookmark rapide.
14. **FAQ** : bêta, récupération de travail perdu (support scanne le contenu
    caché/imbriqué), lasso « non encore implémenté », pas de texte, pas de
    rotation canvas, sauvegarde auto toutes les quelques minutes avec écriture
    vérifiée multi-étapes (ne remplace un save valide qu'après succès du nouveau),
    données 100 % locales sur l'iPad, analytics anonymisées seulement.

---

## 3. Web Integration & Exhibit (le volet web)

### 3.1 Web Integration — « WebXP »
Source : `web-integration.html`.

- Un WebXP est une **« Web Experience »** : un canvas Endless Paper transformé en
  espace en ligne **interactif mais en lecture/navigation seule**.
- Le spectateur peut **explorer librement, zoomer et paner** (« zoom in and out
  as they wish »). Multi-utilisateurs simultanés.
- **Embarquable** sur un site tiers (« embedded in your own website ») — mais la
  page **ne donne aucun détail technique** (pas d'iframe, pas de paramètres
  documentés publiquement).
- **Format d'URL exemple** : `https://endlesspaper.net/webxp/?id=7nrrzK7`.
  (L'analyse zoom mentionne aussi un endpoint `xp.endlesspaper.app/api/
  webxp-integration` côté intégration.)
- **Modèle économique** : tarif basé sur « minimum guaranteed views and
  duration » — plus de vues / plus longtemps en ligne = coût par vue plus bas.
  → C'est un **service payant hébergé**, pas un simple export gratuit.

### 3.2 Exhibit — galerie d'exposition
Source : `exhibit.html`.

- **Galerie curatée** d'œuvres d'artistes réalisées avec l'app, présentées via
  des WebXP embarqués : le public explore sans installer l'app.
- Expérience : zoom, exploration multi-directions, points de navigation (post-its,
  détails, dégradés), « stories within stories », compositions imbriquées.
- **Format d'URL** : `https://endlesspaper.net/[artistname]/?id=[ID]&showNavBar=false`
  (ex. `.../gregcicle/?id=e3pLZ36&showNavBar=false`). Paramètre notable
  **`showNavBar`** (affiche/masque la barre de navigation du viewer).
- Différence avec Web Integration : Exhibit = **vitrine curatée** ; Web
  Integration = **la fonctionnalité** qui produit/embarque les WebXP.
- Techniques d'artistes citées pour guider le regard : dégradés de couleur,
  échelle de composition, contraste de détail, jeux de perspective.

**Implication clone (web-first, différenciateur collab) :** EP ne propose côté
web que du **consommer** (viewer read-only payant). Notre produit vise
l'**édition web complète + collaboration temps réel**, ce qu'EP n'a pas. Le
viewer WebXP est néanmoins la référence d'UX de zoom/pan à égaler (cf. §1.8).

---

## 4. Beta Version

Source : `beta.html`.

- **Aucune bêta active** actuellement (« There aren't any new beta yet »).
  Les features bêta précédentes ont été intégrées à la version publique.
- **Rejoindre** : installer TestFlight sur iPad → app → réglages → onglet
  Information → « Experimental Features » → email → « Request ». Apple envoie
  l'invitation TestFlight quand une bêta est dispo (délai de plusieurs jours).
- La bêta préserve les données existantes, n'ajoute que des features
  expérimentales. Pas de roadmap datée ni de feature nommée annoncée
  (« additional features are still under development »).
- Attribution demandée aux testeurs qui partagent : taguer `@endlesspaper.app`.

---

## 5. Table « fonctionnalité EP → état chez nous »

> Colonne EP factuelle (ce que fait l'app officielle). Colonne « chez nous »
> laissée à remplir volontairement (à statuer par l'équipe, pas de supposition).

| Fonctionnalité EP | Comportement EP (résumé) | État chez nous |
|---|---|---|
| Canvas infini zoom/pan | échelle quasi infinie, pinch, pas de rotation | _à remplir_ |
| Sensation de zoom | facteur doux ~1−0,0025·delta, lissé, vers curseur | _à remplir_ |
| Pen | largeur uniforme, pression modérée, 2 tailles | _à remplir_ |
| Paint Brush | épaisseur variable, forte pression, slider | _à remplir_ |
| Technical Pen | épaisseur constante, 13 tailles, sans pression | _à remplir_ |
| Highlighter | surligneur, embouts droit/rond, sans pression | _à remplir_ |
| Thickness Lock | épaisseur indépendante du zoom | _à remplir_ |
| Règle / lignes droites + snap | mode ligne droite, connexion aux traits | _à remplir_ |
| Gomme par calque | efface un calque ou tous les visibles | _à remplir_ |
| Gomme par niveau de zoom | 3 niveaux (arrière/courant/avant) | _à remplir_ |
| Sélection / lasso | NON implémenté chez EP (prévu) | _à remplir_ |
| Calques (×4) | rename + show/hide par calque | _à remplir_ |
| Couleurs — roue 119 | rotation, tap, haute visibilité | _à remplir_ |
| Couleurs — advanced H/S/B/hex | ~16,7 M, sliders, comparaison | _à remplir_ |
| Pipette | maintien doigt + tap stylet | _à remplir_ |
| Palettes custom | 4 défaut/brosse, sauvegarde, tri | _à remplir_ |
| Import images | drag-drop / split-screen, pas de vectorisation | _à remplir_ |
| Transform images | move/scale/rotate, snap 45°, transparency picking | _à remplir_ |
| Menu image | duplicate/front/back/layers/replace/remove/lock | _à remplir_ |
| Bookmarks (position+zoom) | navigation instantanée, création rapide | _à remplir_ |
| Dossiers de bookmarks | imbriquables, tri | _à remplir_ |
| Bookmarks prédéfinis | Origin / Session / Global View | _à remplir_ |
| Internal links | rouvre à un bookmark (appareil only) | _à remplir_ |
| Presentations | aspect ratio, slides=bookmarks, timer, clicker | _à remplir_ |
| Annotation en présentation | dessin pendant la présentation | _à remplir_ |
| Export PNG/JPG/HEIC | crop, DPI, fond transparent, validation RAM | _à remplir_ |
| Export PDF vecteur/raster | crop, DPI, zoom quasi infini (vecteur) | _à remplir_ |
| Export PDF multi-pages | 1 bookmark = 1 page | _à remplir_ |
| Export SVG | (non EP ; c'est notre seul export Stage 1) | _à remplir_ |
| Archive (backup/transfert) | bundle complet, import/export | _à remplir_ |
| Live Broadcast | viewport temps réel, qualité, lien | _à remplir_ |
| Multi-canvas + révisions | galerie, révision active étoilée | _à remplir_ |
| Undo/redo illimité (session) | 2 doigts undo / 3 doigts redo | _à remplir_ |
| Sauvegarde auto vérifiée | quelques minutes, écriture sûre | _à remplir_ |
| Thèmes (×6) + custom | change fond + palettes, pas les traits | _à remplir_ |
| Dark mode (3 modes) | follow/light/dark | _à remplir_ |
| Adaptive bullets | grille réglable | _à remplir_ |
| Mode gaucher | UI repositionnée | _à remplir_ |
| Actions Apple Pencil | squeeze / double-tap configurables | _à remplir_ |
| Touch hotspots (record) | points doigts pour pédagogie | _à remplir_ |
| Saisie de texte | NON supporté chez EP | _à remplir_ |
| Rotation du canvas | NON supporté chez EP | _à remplir_ |
| WebXP viewer embarquable | read-only, zoom/pan, payant hébergé | _à remplir_ |
| Exhibit (galerie curatée) | vitrine artistes, param showNavBar | _à remplir_ |
| 100 % local / privé | données sur l'appareil, analytics anonymes | _à remplir_ |

---

*Fin de l'analyse. Sources : endlesspaper.app (index, web-integration, exhibit,
manual v1.6.0, beta), lues le 2026-07-16 ; complété par
`docs/validation/analyse-zoom-endlesspaper.md`.*
