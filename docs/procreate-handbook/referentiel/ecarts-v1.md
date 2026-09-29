# Écarts V1 — ce que Procreate fait et qu'aucun plan d'Encre ne prévoit encore

> 30/09/2026, `vague10-theme` (HEAD `5600e30`). Lecture seule, rien dans `src/` ni `index.html`.
> **Question posée** : dans le relevé exhaustif du manuel Procreate (`referentiel/1…4`, ~870 entrées), quelles
> fonctions, quels réglages, gestes et comportements (hors **Animation** et **peinture 3D**, reportées par Reda) sont
> ABSENTS ou PARTIELS dans Encre ET ne sont couverts par AUCUN item de `docs/atelier/feuille-de-route-finalisation.md`
> (P0 à P7), ni par la spec `docs/moteur-brosses/spec.md`, ni par la spec `docs/remplissage/spec.md`, ni par les études
> `docs/ui-procreate/1…4` (que la feuille de route adopte en P6) ? Autrement dit : ce qu'on oublierait sinon.
>
> **Méthode** — les quatre relevés lus en entier (hors Animation et 3D) ; chaque entrée confrontée aux documents de
> plan ci-dessus ; l'état d'Encre pris dans `docs/comparatif-procreate-2026-09/1…5` quand il y est prouvé, sinon
> tranché par un grep ciblé au code. **Règles de décompte** : un manque noté dans un comparatif mais sans item au plan
> EST compté (mention « noté au comparatif ») ; la ligne fourre-tout de P6 bis (« Tout manque restant du relevé ») ne
> compte pas comme couverture, puisque c'est l'objet de ce document ; les items que P6 bis nomme (CMYK/ICC, PWA, survol
> du stylet, FacePaint, diffusion, outils à ancres, équivalents de squeeze/Scribble/widgets) sont couverts.
>
> Abréviations : **Rel.1** = `1-interface-galerie-actions.md`, **Rel.2** = `2-brosses-couleurs.md`, **Rel.3** =
> `3-calques-texte-guides-pages-animation.md`, **Rel.4** = `4-selections-transform-ajustements-3d.md` ; « FdR » =
> feuille de route ; « UI n » = `docs/ui-procreate/n-…md`. Priorité (échelle des comparatifs) : **P0** = un artiste
> Procreate le cherche dans la première heure · **P1** = dans la première semaine · **P2** = usage spécialisé.
> Effort : **S** = une tranche · **M** = 2 à 4 tranches · **L** = chantier. Les numéros de ligne sont ceux de HEAD ;
> `~` quand ils viennent d'un comparatif et ont pu glisser de quelques lignes.

## Résumé chiffré

**71 écarts** hors plan : **4 P0**, **11 P1**, **56 P2** — soit **48 S**, **18 M**, **5 L**. S'y ajoutent
**5 fonctions reportées « après la V1 » par une spec** alors que le périmètre les inclut (annexe A, non comptées),
et **16 fonctions impossibles sur le web**, chacune avec son équivalent (fin du document).

| Zone | Écarts | P0 | P1 | P2 | S | M | L |
|---|---:|---:|---:|---:|---:|---:|---:|
| Interface & gestes | 20 | 1 | 4 | 15 | 15 | 5 | 0 |
| Galerie | 9 | 0 | 1 | 8 | 6 | 1 | 2 |
| Actions, Préférences, Partage | 9 | 0 | 2 | 7 | 6 | 2 | 1 |
| Brosses (hors moteur de rendu) | 4 | 0 | 1 | 3 | 3 | 0 | 1 |
| Couleurs | 3 | 0 | 0 | 3 | 3 | 0 | 0 |
| Calques | 8 | 1 | 1 | 6 | 5 | 3 | 0 |
| Texte | 3 | 0 | 1 | 2 | 1 | 2 | 0 |
| Guides (et QuickShape) | 3 | 0 | 1 | 2 | 2 | 1 | 0 |
| Page Assist | 1 | 0 | 0 | 1 | 0 | 1 | 0 |
| Sélections | 4 | 1 | 0 | 3 | 1 | 2 | 1 |
| Transformations | 6 | 1 | 0 | 5 | 5 | 1 | 0 |
| Ajustements | 1 | 0 | 0 | 1 | 1 | 0 | 0 |
| **Total** | **71** | **4** | **11** | **56** | **48** | **18** | **5** |

Lecture : la parité « gros morceaux » est bien tenue par le plan (moteur de brosses, remplissage, masque de calque,
presse-papiers, Warp, Liquify, Clone, texte plein, calque-image, PSD, refonte UI). Ce qui passe entre les mailles, ce
sont surtout des **comportements transverses** (la sélection qui masque la peinture, la transformation qui prend le
calque, la fusion qui garde l'aspect), **l'entrée stylet sur le web** (bout gomme, boutons, doigt, survol) et le
**contenu** (catalogue de brosses, polices).

## Les 15 écarts qui pèsent le plus

| # | Écart | Zone | P | Effort |
|---|---|---|---|---|
| 1 | **La sélection comme MASQUE** : sélectionner une zone puis peindre, gommer, remplir ou flouter DEDANS — aujourd'hui changer d'outil vide la sélection, et une sélection ne prend que des traits (SE1) | Sélections | P0 | L |
| 2 | **Transformer sans sélection = tout le calque actif** : `V` ouvre une barre vide au lieu de prendre le calque (TR1) | Transform | P0 | S |
| 3 | **Fusionner vers le bas perd l'opacité et le mode de fusion du calque du dessus**, sans avertir — le dessin change d'aspect (CA1, à confirmer au banc) | Calques | P0 | S |
| 4 | **Bout gomme du stylet Wacom ignoré** : retourner le stylet ne fait rien (`button` 5 rejeté) (IG1) | Interface | P0 | S |
| 5 | **Catalogue d'usine au niveau de Procreate** : le plan vise ~20 brosses, Procreate en livre ~200 en 18 familles, plus 100+ grains et formes (BR1) | Brosses | P1 | L |
| 6 | **Sélectionner et transformer sur plusieurs calques** (principal + secondaires, groupe entier) (CA2) | Calques | P1 | M |
| 7 | **« Le doigt ne peint pas »** : sans cette option, la paume et le doigt dessinent sur iPad + Pencil (IG3) | Interface | P1 | S |
| 8 | **Taille et opacité au survol du stylet** (équivalent web : touche + glisser) (IG4) | Interface | P1 | S |
| 9 | **QuickShape « Modifier la forme »** : les nœuds d'édition après le relâché, reportés et écrits comme tels au code (GU2) | Guides | P1 | M |
| 10 | **Référence en mode Canvas** : fenêtre flottante qui montre tout le document en direct — la mini-carte dont un canvas infini a le plus besoin (AP4) | Actions | P1 | M |
| 11 | **Contrôle précis sur TOUS les curseurs**, pas seulement la barre latérale (IG5) | Interface | P1 | M |
| 12 | **Boutons latéraux du stylet assignables** (équivalent du double-tap et du squeeze) (IG2) | Interface | P1 | M |
| 13 | **Image de référence persistée avec le document** (aujourd'hui perdue à la fermeture) et pivotable (AP5) | Actions | P1 | S |
| 14 | **Importer une image dans la Galerie = nouveau document** (P4 ne prévoit que le calque-image dans un document ouvert) (GA1) | Galerie | P1 | S |
| 15 | **Polices du système** (Local Font Access API) — 5 fontes DejaVu latines aujourd'hui (TX1) | Texte | P1 | S |

---

## 1. Interface & gestes

| # | Procreate (§ du relevé) | État dans Encre (preuve) | Ce qu'il faut faire | P | Effort |
|---|---|---|---|---|---|
| IG1 | Gomme « quel que soit l'outil » par un déclencheur ; double-tap du Pencil = outil ↔ gomme par défaut (Rel.1 § Gesture Controls — Painting Gestures ; § Apple Pencil › Double-Tap) | Absent : `main.ts:17386` `if (e.button !== 0 …) return` — le bout gomme d'un stylet Wacom arrive en `button` 5 / `buttons & 32` et est rejeté, rien ne se passe | Stylet retourné = gomme momentanée (brosse de gomme courante), retour à l'outil au relâché ; souris inchangée. Reda peint au Wacom : c'est le premier réflexe | **P0** | S |
| IG2 | Double-tap (Pencil 2) et squeeze (Pencil Pro) assignables : pipette, QuickMenu, QuickShape, Layer Select, outil précédent (Rel.1 § Apple Pencil › Double-Tap, Squeeze) | Absent : même garde `main.ts:17386` (le bouton latéral arrive en `button` 2) ; seul le bouton du milieu sert, au pan (`nav.ts:687`) | Rubrique « Stylet » des Contrôles gestuels : bouton latéral → Pipette · Gomme momentanée · Outil précédent · QuickMenu · Annuler · Aucun. Recoupe P6 bis (« équivalents web du squeeze ») : à y rattacher | P1 | M |
| IG3 | *Disable Touch actions* : le doigt ne déclenche plus que les gestes (Rel.1 § Gesture Options) | Absent : aucune préférence ; `main.ts:7292` « le premier doigt d'un tap DESSINE — il n'y a pas de réjection de paume » | Option « Le doigt ne peint pas » (proposée d'office dès qu'un stylet a été vu) : au toucher, le doigt navigue et fait les gestes, le stylet et la souris dessinent. Indispensable aux testeurs iPad | P1 | S |
| IG4 | *Hover Gestures* : pincer en survol = taille, glisser = opacité (Rel.1 § Gestures › Hover Gestures) | Absent : aucun modificateur de redimensionnement au glissé (`altKey && ctrlKey` introuvable dans `main.ts`, `nav.ts`) | Touche maintenue (⌃⌥ façon Photoshop, à arbitrer) + glisser horizontal = taille, vertical = opacité, avec le contour de pointe (P1) comme aperçu ; marche au Wacom en survol comme à la souris | P1 | S |
| IG5 | *Precise Slider Control* « sur n'importe quel curseur » (Rel.1 § Gestures ; § Brush size) | Absent (comparatif 1 §1.2 : « aucune occurrence ») ; UI 3 §2 ne le prévoit qu'à la barre latérale, en P2 | Un seul composant de curseur (C5 de UI 4) qui démultiplie le pas quand le pointeur s'éloigne de la piste (⇧ = fin) : Studio, ajustements, opacité de calque, guides, texte | P1 | M |
| IG6 | Déclencheurs combinés des Contrôles gestuels : carré Modify tapé / maintenu / + toucher / + stylet, toucher-maintenir ; « forcer » Gomme, Doigt, Dessin assisté, Pipette, QuickShape, QuickMenu, Layer Select, Copier-coller (Rel.1 § Gesture Controls, § Gesture Glossary) | Partiel : `gestes.ts:125` (`GESTES_USINE`) ne connaît que les taps à 2-5 doigts et le frotter ; l'écran par fonction de UI 3 §3.5 n'a pas ces déclencheurs | Pour chaque fonction, choisir un déclencheur parmi : carré tapé / maintenu, carré + clic canvas, carré + stylet, bouton du stylet (IG2), touche maintenue, toucher-maintenir ; l'action vaut quel que soit l'outil ; conflits détectés comme aujourd'hui | P2 | M |
| IG7 | *Advanced cursor* : visible au survol / en peignant / les deux ; contour « contraste adaptatif » / « couleur active » / « par brosse » (Rel.1 § Preferences) | Partiel : seul le cercle gris de la gomme (`main.ts:5402`) ; P1 prévoit le contour de pointe, UI 3 §6 un seul interrupteur | Les deux réglages globaux ; « par brosse » renvoie au *Cursor Outline* du Studio (déjà dans la spec moteur § 1.6) | P2 | S |
| IG8 | *Movable Sidebar* (Rel.1 § Interface) | Absent : barre centrée fixe (`#sidebar`, `index.html` ~4390) ; noté au comparatif 1 §1.1 | Poignée pour la glisser en hauteur, position mémorisée par main (droitier/gaucher) | P2 | S |
| IG9 | Plein écran *Automatic* : l'interface se retire quand on peint, revient après un délai réglable (Rel.1 § Full-Screen Gestures) | Absent : plein écran à la demande seulement (`⇧F`, `setPleinEcran`) | Option « Masquer l'interface en peignant » + curseur de délai | P2 | S |
| IG10 | *Rotate with pinch zoom* on/off (Rel.1 § Gesture Options) | Absent : la torsion du pincement tourne toujours (`nav.ts:820`) | Interrupteur « Tourner en pinçant » (défaut : actif) | P2 | S |
| IG11 | Tap à 4 doigts = plein écran par défaut (Rel.1 § Gestures) | Partiel : l'action existe mais le défaut est `tap4: 'retablir'` (`gestes.ts:128`) ; noté au comparatif 1 §1.1 | Défaut Procreate — arbitrage de Reda (change une habitude) | P2 | S |
| IG12 | *Single Touch Gestures Companion* : Annuler, Rétablir, Zoom à un doigt, Déplacer, Ajuster (Rel.1 § Accessibility Gestures, Single Touch Zoom/Move) | Absent (comparatif 1 §1.3) | Fenêtre flottante à 5 boutons ; Zoom/Déplacer = modes où un seul pointeur zoome (rayon depuis le centre, plus fin près du bord) ou déplace la vue ; stylet seul sur tablette, accessibilité | P2 | M |
| IG13 | *Feedback Sounds* (Rel.1 § Accessibility) | Absent : aucun `AudioContext` dans `src/` ; noté au comparatif 1 §1.3 | Sons courts optionnels (réussite / refus) doublant les toasts ; éteints par défaut | P2 | S |
| IG14 | *Tap Assistance – Initial Touch Location* (Rel.1 § Accessibility) | Absent (écarté « hors périmètre » au comparatif 1, levé le 30/09) | Option d'accessibilité (tremblements) : un geste ne retient que son premier contact, les suivants sont ignorés | P2 | S |
| IG15 | *Project Canvas* sur un second écran (Rel.1 § Interface, § Preferences) | Absent (comparatif 1 §1.1 : « hors périmètre web », levé par la décision du 30/09) | Fenêtre « Projection » : canvas seul, sans interface, vue suivie ou figée ; placée sur l'autre écran par la Window Management API (Chrome), sinon fenêtre à glisser | P2 | M |
| IG16 | Raccourcis : ⌘D, ⌘⌫, ⌘J (dupliquer), ⌘U, ⌘B, ⌘;, ⌘0, ⌘, (Rel.1 § Keyboard Shortcuts) | Partiel : le gestionnaire (`main.ts:25283-25400`) n'a que ⌘Z, ⌘C/⌘X, ⌘J = Recoller, ⌘G, ⌘V (refus), ⌘A, ⇧⌘A | ⌘D désélectionner · ⌘⌫ vider le calque ou la sélection · ⌘U Teinte/Saturation/Luminosité · ⌘B Balance · ⌘; visibilité du guide · ⌘0 plein écran (alias de ⇧F) · ⌘, Préférences · ⌘O ouvrir un `.encre` · « Dupliquer » sur une autre touche (⌘J est pris). ⌘K est déjà prévu (UI 3 §1) | P2 | S |
| IG17 | Recherche d'une fonction et de son raccourci (barre de menus, onglet Help qui cherche ; maintien de ⌘ = raccourcis) (Rel.1 § Shortcut access methods) | Partiel : `?` ouvre un aide-mémoire statique (`toggleAide`) | Palette de commandes (maintien de ⌘ ou ⇧⌘P) : champ de recherche sur toutes les actions, exécution directe, raccourci affiché | P2 | S |
| IG18 | *QuickMenu Profiles* (Rel.1 § QuickMenu) | Absent et écarté : `quickmenu.ts:19` « Profils multiples : ÉCARTÉS » ; UI 3 §4 confirme | Jeux de 6 actions nommés, bascule par le centre du menu, création et renommage | P2 | S |
| IG19 | Catalogue de 59 actions et déclencheur au toucher/stylet (Rel.1 § Customize QuickMenu, § Enable QuickMenu) | Partiel : ~20 actions (`main.ts` ~25050-25100), touche `q` seule ; UI 3 §4 n'ajoute que 7 chemins | Toutes les actions Procreate hors Animation/3D qui ont un chemin chez nous : Taille réelle, Brosse précédente, Couleur précédente, Visibilité et Solo du calque, Opacité du calque, Sélectionner le contenu, Pipette, Remplir le calque, visibilité de chaque guide, Dessin assisté, Retourner H/V, Référence, Liquify/Clone quand ils existeront ; ouverture au bouton du stylet (IG2) et au clic droit sur le canvas | P2 | S |
| IG20 | Menu Copier-Coller flottant (Couper, Copier, Copier tout, Dupliquer, Couper-coller, Coller) et son geste 3 doigts vers le bas (Rel.1 § Copy Paste Menu) | Absent : ⌘V refuse (`main.ts:25372`) ; P5 prévoit le presse-papiers, pas ce menu ni son geste | Une fois P5 livré : palette flottante à 6 actions, ouverte par le geste 3 doigts (tablette), le QuickMenu ou un déclencheur IG6 | P2 | S |

## 2. Galerie

| # | Procreate (§ du relevé) | État dans Encre (preuve) | Ce qu'il faut faire | P | Effort |
|---|---|---|---|---|---|
| GA1 | Import / Photo / glisser-déposer d'images dans la Galerie = nouvelle œuvre (Rel.1 § Import and Share) | Absent : seul `.encre` s'importe (`nav.ts` ~1060-1078, `main.ts` ~23383-23403) ; P4 prévoit le calque-image DANS un document ouvert | « Importer » de la Galerie et dépôt sur la grille acceptent PNG/JPEG/WebP (PSD aplati en attendant l'import à calques de P5) : nouveau document dont le premier calque est un calque-image cadré. Dépend de P4 | P1 | S |
| GA2 | Import d'un PDF : une page par calque, rastérisée, fond blanc → transparent ; ouvre Page Assist (Rel.1 § Import PDF ; Rel.3 § Page Assist › Activate — PDF) | Absent : aucun lecteur PDF (`pdf.ts` ne fait qu'écrire) ; noté au comparatif 1 §2 | pdf.js (licence Apache 2.0, à valider contre la règle « tout MIT/gratuit ») : chaque page → un calque-image (P4), rangées côte à côte sur le canvas ou en mode Pages (PA1) | P2 | L |
| GA3 | Format `.procreate` (Rel.1 § File Types) — le chemin de migration des artistes Procreate | Absent : aucune trace | Lecteur de `.procreate` (ZIP + `Document.archive` NSKeyedArchiver + tuiles de calques compressées LZO) → un calque-image par calque avec nom, opacité, visibilité, mode de fusion. Réutilise les lecteurs ZIP/bplist de la tranche I1 de la spec moteur ; décodeur LZO à écrire (~150 lignes) | P2 | L |
| GA4 | TIFF et HEIC à l'import, TIFF à l'export (Rel.1 § File Types, § Share › TIFF) | Absent : export `png`/`jpeg` + `svg`/`pdf` (`exporter.ts:62`, `:84`) ; noté au comparatif 1 §2 | TIFF en lecture et écriture sans dépendance (non compressé ou LZW) ; HEIC là où le navigateur le décode (Safari), refus nommé ailleurs | P2 | S |
| GA5 | *Canvas Templates* éditables et supprimables, *Custom Canvas* (Rel.1 § Create) | Partiel : UI 3 §5 prévoit 5 papiers d'usine fixes | « Enregistrer comme modèle » (fond, thème du papier, guide, calques de départ nommés, brosse) ; liste éditable et supprimable dans le « + » de la Galerie | P2 | S |
| GA6 | *Rotate artwork* : pivoter une vignette (Rel.1 § Organize) | Absent (`galerie.ts`) | Rotation de la vignette et de l'aperçu par pas de 90°, mémorisée au catalogue (jamais dans le document) | P2 | S |
| GA7 | *Hover to Preview* : au survol, le time-lapse se joue dans la vignette (Rel.1 § Preview) | Absent ; l'aperçu plein écran est prévu (P5, UI 3 §5), pas l'animation | Au survol (souris, Wacom), la vignette rejoue en accéléré une version réduite du rejeu reconstruit (`rejeu.ts`), calculée hors du document ouvert | P2 | M |
| GA8 | Glisser hors de l'app = exporter (œuvre, calque, brosse, palette) ; format préféré réglable (Rel.1 § Drag and Drop, § Advanced Settings ; Rel.3 § Layers › Drag and Drop Export ; Rel.2 § Share with Drag and Drop) | Absent : aucun `DownloadURL` dans `src/` | `dragstart` + `DownloadURL` (Chrome) sur vignettes de Galerie, rangées de calques, de palettes et de brosses → fichier sur le bureau ; format préféré dans les Préférences | P2 | S |
| GA9 | Partage système : AirDrop, Imprimer, Copier, Enregistrer (Rel.1 § iPadOS Sharing ; § Share › Destinations) | Absent : téléchargement seul, aucun `navigator.share` ni `window.print` | « Partager… » par Web Share (fichiers) quand le navigateur le permet, sinon téléchargement ; « Imprimer » (export dans une page d'impression) | P2 | S |

## 3. Actions, Préférences, Partage

| # | Procreate (§ du relevé) | État dans Encre (preuve) | Ce qu'il faut faire | P | Effort |
|---|---|---|---|---|---|
| AP1 | *Share Layers* : PDF (une page par calque), PNG (un fichier par calque) (Rel.1 § Share Layers ; Rel.3 § Share) | Absent : exports « une page, une vue » (`pdf.ts`, `exporter.ts`) ; noté au comparatif 1 §3 ; le menu de lot de UI 2 A1 le suppose (« s'il existe un export par calque ») | Section « Par calque » de Partager : PDF multipage (bas → haut), PNG par calque en ZIP (l'écrivain ZIP de `.encre` existe), SVG par calque ; calques visibles, ou calques cochés depuis le menu de lot | P2 | M |
| AP2 | *About this artwork* : titre, auteur, photo, signature manuscrite embarquée ; *Tracked time* (Rel.1 § Canvas Information) | Absent : l'écran Infos prévu (UI 3 §3.2) n'a ni auteur, ni signature, ni temps passé ; noté au comparatif 1 §3 | Auteur + photo + signature dessinée (un petit tracé vectoriel) dans le document et le `.encre`, montrés à l'ouverture d'un fichier reçu ; temps de travail cumulé (onglet actif, hors chemin chaud) | P2 | S |
| AP3 | *Take a Photo* → calque (Rel.1 § Add) | Absent : aucun `getUserMedia` ; P6 bis ne cite que « FacePaint et fond caméra » | Capture caméra → calque-image (P4) ; sur iPad Safari, `<input capture>` suffit | P2 | S |
| AP4 | *Reference Companion* en mode **Canvas** : fenêtre flottante qui montre tout le canvas en direct, zoom/pan et pipette dedans (Rel.1 § Reference Canvas, Reference Image) | Absent : `reference.ts` = une image ancrée au monde ; P4 prévoit une fenêtre flottante pour les IMAGES seulement | Fenêtre déplaçable/redimensionnable qui montre le document entier (ou un repère choisi) en direct, avec pipette ; rendu d'une vignette à cadence basse, jamais dans le chemin du trait. Sur un canvas infini, c'est la mini-carte « où suis-je ? » | P1 | M |
| AP5 | Référence Image conservée ; manipulation libre (Rel.1 § Reference Image) | Partiel : session seulement (`reference.ts:46-54`, choix écrit), pas de rotation propre ; noté au comparatif 5 §4 (P1/P2) | Image (réduite, blob IndexedDB) et cadrage sauvés avec le document et dans le `.encre` ; rotation à la poignée, crans de 15°. Distincte du calque-image de P4, qui s'exporte | P1 | S |
| AP6 | *Time-lapse Settings* (1080p → 4K, Low → Lossless, fond transparent) ; *Replay* : glisser = défiler, zoom et pan pendant la lecture (Rel.1 § Create, § Video) | Partiel : résolution = celle du canvas à l'écran (`rejeu.ts:263`), débit fixe (`rejeu.ts:408`) ; le rejeu plein écran (P2 de la séance 2, UI 3 §3.4) ne prévoit ni défilement manuel ni zoom | Résolution de sortie indépendante de la fenêtre (1080p, 1440p, 4K), qualité, fond transparent (WebM VP9 alpha) ; pendant la lecture : glisser = avancer/reculer, molette/pincement = zoom | P2 | S |
| AP7 | *Maximum Speed Distance* (Rel.1 § Advanced Settings) | Absent : constante `VITESSE_REF = 2.5` (`dynamics.ts:105`) | La régler dans « Pression et lissage » (global des dynamiques de vitesse) | P2 | S |
| AP8 | *Brush scaling* : relatif au canvas / à l'écran (Rel.1 § Preferences) | Partiel : verrou d'épaisseur PAR trait (`k`), aucun choix global du défaut ; noté au comparatif 1 §3 | Préférence « Taille des brosses : suit le dessin (défaut) / constante à l'écran », qui fixe l'état initial du verrou | P2 | S |
| AP9 | Langue de l'app, 19 langues (Rel.1 § Advanced Settings › Language) | Absent : français seul (`index.html:2` `<html lang="fr">`), aucun mécanisme ; noté au comparatif 1 §3 | Chaînes (≈ 180 appels de `toast`, infobulles, menus) sorties vers un catalogue, anglais d'abord, choix dans les Préférences. Décision produit de Reda (public visé, P7) | P2 | L |

## 4. Brosses — hors moteur de rendu

Tout le Brush Studio (14 attributs), la bibliothèque (familles, créer, dupliquer, rechercher, Récentes, épinglées),
l'import/export `.brush`/`.brushset`/`.abr`, le doigt, la gomme douce et le Dual Brush sont couverts par la spec moteur
(§ 1, phases I à IV) et UI 1. Restent :

| # | Procreate (§ du relevé) | État dans Encre (preuve) | Ce qu'il faut faire | P | Effort |
|---|---|---|---|---|---|
| BR1 | Le CONTENU : 18 familles Procreate (Crayons, Stylos, Encres, Marqueurs, Pastels, Huiles, Peintures, Gouache, Aquarelle, Fusains, Bases, Lettrage, BD/trames, Design, Grunge, Street Art, Numérique, Créatif) + Classic (Aérographe, Éléments — fumée, flammes, eau, nuages —, Luminance — bokeh, étincelles —, Textures…), et 100+ grains et formes recherchables (Rel.2 § Brush Set Categories, Classic Library, Source Library) | Partiel : 16 brosses (`tools.ts:182`) ; FdR P2 vise « ~20 brosses d'usine » ; la spec moteur fournit les MÉCANISMES, pas le contenu | Objectif chiffré à inscrire : 18 familles × ~8 brosses (~150) sur le moteur `couverture`, au fil de ses phases ; ~60 grains et ~40 formes, procéduraux ou photographiés libres de droits (jamais ceux de Procreate) ; chaque brosse éprouvée à l'atelier | P1 | L |
| BR2 | Appui long sur Peindre/Doigt/Gomme inactif = transfert de la brosse, de la taille et de l'opacité (Rel.2 § Erase, astuce officielle) | Absent ; UI 1 §C prévoit que chaque outil retienne SA brosse, pas le transfert | Appui long (ou ⌥-clic) sur Gomme ou Doigt = y reprendre la brosse, la taille et l'opacité de l'outil courant | P2 | S |
| BR3 | *Customize icon* d'une famille ; défaut = premier emoji du nom (Rel.2 § Brush Library Basics) | Absent ; UI 1 §A donne une icône fixe aux familles d'usine, rien pour « Mes brosses » | Choix d'icône (glyphes maison) au menu d'une famille ; défaut = premier emoji du nom, sinon une initiale | P2 | S |
| BR4 | Glisser plusieurs brosses d'un coup (pile avec compteur), déplacer vers une autre bibliothèque (Rel.2 § Drag and drop, Moving between Libraries) | Partiel : UI 1 §A prévoit le glisser d'UNE brosse (`rowdrag.ts`) | ⌘/⇧-clic pour en prendre plusieurs (badge « +N »), dépôt dans une famille ou une autre bibliothèque (⌥ = copier) | P2 | S |

## 5. Couleurs

Le panneau à 5 onglets, l'historique, le Companion, la pipette, les palettes et les thèmes existent ; ColorDrop,
SwatchDrop, Continuer à remplir et le calque de référence sont dans la spec remplissage ; la refonte est dans UI 2 ;
l'import `.swatches` et « palette depuis une image » dans FdR P3 ; P3/CMJN/ICC dans P6 bis. Restent :

| # | Procreate (§ du relevé) | État dans Encre (preuve) | Ce qu'il faut faire | P | Effort |
|---|---|---|---|---|---|
| CO1 | *Palette Capture from Camera*, modes Visual / Indexed (Rel.2 § Palettes) | Absent : aucun `getUserMedia` ; P3 et UI 2 §B8 ne prévoient que fichier et photo | Flux caméra + grille de pastilles, obturateur, deux modes (couleurs de la zone de la grille / de toute l'image), même extracteur que l'import d'image | P2 | S |
| CO2 | Import Adobe `.ASE` et `.ACO` (Rel.2 § Import Adobe® color palettes) | Absent ; P3 ne nomme que `.swatches` et l'image ; noté au comparatif 4 §1 | Deux lecteurs binaires courts, nom de palette repris, CMJN/Lab convertis en sRGB | P2 | S |
| CO3 | *Reorder Swatches* ; glisser une couleur (historique, réticule d'Harmonie) dans une palette (Rel.2 § Palettes ; § Harmony › Selecting Colors) | Absent : pastilles seulement ajoutées ou supprimées (`palette.ts:2335`, `:2346`), aucun gestionnaire de dépôt dans `palette.ts` ; UI 2 §B7 prévoit « clic sur case vide = ranger », pas le glisser | Glisser une pastille = la déplacer (⌥ = copier) ; glisser une couleur de l'historique ou de l'Harmonie sur une case = l'y ranger | P2 | S |

## 6. Calques

Masque de calque, Layer Select, actions en lot (FdR P5, UI 2 A1/T6), calque de référence (spec remplissage T7),
balayages, pincer pour fusionner, touche O d'opacité (UI 2 A3-A7) sont couverts. Restent :

| # | Procreate (§ du relevé) | État dans Encre (preuve) | Ce qu'il faut faire | P | Effort |
|---|---|---|---|---|---|
| CA1 | *Merge Down* : le mode de fusion (et l'opacité) du dessus se répercute sur le résultat (Rel.3 § Options › Merge Down) | **Partiel et silencieux** : `main.ts:20785` recopie chaque trait avec son seul alpha dans le calque du dessous ; l'opacité et le mode du calque du dessus sont perdus, et le dessous impose les siens — un calque à 50 % ou en Produit change d'aspect à la fusion, sans message, alors que des effets ou masques différents sont, eux, refusés (`main.ts:20768`). Lecture de code : à confirmer au banc | Fusion directe seulement si les deux calques sont Normal à 100 % (hors effets) ; sinon refus qui dit pourquoi, comme pour les effets ; quand P4 existera, proposer « Aplatir en image » ; le mode par trait de la spec moteur (R3) rendra certains cas exacts. Même règle pour « Fusionner » en lot et le pincement | **P0** | S |
| CA2 | Sélection et Transformation appliquées à TOUS les calques sélectionnés (principal + secondaires) ; taper un groupe = le transformer entier (Rel.3 § Organize › Utilisation des calques sélectionnés, Group Layers — Select) | Absent : la sélection ne voit que le calque actif (`dansCalqueActif`, `main.ts:12883-12887`) ; les calques secondaires (⌘clic, `layerpanel.ts` ~57-60) ne servent qu'aux opérations du panneau | Lasso, ⌘A, Transformer et Déplacer portent sur les traits de tous les calques cochés (chacun reste dans son calque) ; tap sur un groupe = tout le groupe ; Copier/Couper restent au calque principal (règle Procreate) | P1 | M |
| CA3 | Groupes imbriqués (« Ungroup » remonte au groupe parent) (Rel.3 § Group Layers — Ungroup) | Absent : un niveau (`LayerGroup` sans parent, `layers.ts:272-278` ; `groupId` unique, `layers.ts:73`) | `parentId` sur le groupe, panneau en arbre (retrait par niveau), Dégrouper → parent, visibilité en cascade, persistance et `.encre` | P2 | M |
| CA4 | *New Private Layer* : exclu des exports, du time-lapse et des vignettes (Rel.3 § Create ; Rel.1 § Add) | Absent (aucun drapeau sur `LayerRec`) ; noté au comparatif 3 §1 | Drapeau « privé » (menu du calque, « Ajouter en privé ») respecté par PNG/JPEG/SVG/PDF, rejeu et vignettes ; sous-libellé « Privé » | P2 | S |
| CA5 | Déplacer des calques vers un autre document ; déposer des calques dans la Galerie = un document par calque (Rel.3 § Move — Between Canvases, Drop Layers) | Absent : documents étanches (`galerie.ts`) ; P5 prévoit le presse-papiers entre documents (le contenu), pas le transfert de calques | Menu du calque « Envoyer vers… » (documents de la Galerie) et « Nouveau document depuis ce calque » ; traits intacts, calque avec nom, mode et opacité (mieux que Procreate, qui aplatit) | P2 | M |
| CA6 | Mode de fusion *Shade* (Rel.3 § Blend Modes) | Absent : 26 modes sans Shade (`blendmodes.ts:20-46`) | Ajouter la variante d'Assombrir ; sert surtout à la fidélité des imports PSD et `.procreate` | P2 | S |
| CA7 | Gestes de rangée : Alpha Lock (glisser 2 doigts →), Sélectionner le contenu (maintien 2 doigts) (Rel.1 § Layer Gestures ; Rel.3 § Alpha Lock, Select) | Partiel : seul le Solo a un raccourci (⌥ ou appui long sur la case, `layerpanel.ts:703-711`) | ⌘-clic sur la vignette = Sélectionner le contenu (convention Photoshop), ⌥-clic = Alpha Lock ; gestes à 2 doigts sur tablette | P2 | S |
| CA8 | *Invert* dans le menu du calque (Rel.3 § Options) | Partiel : l'effet existe (Ajustements › Inverser, `index.html:4921`) mais UI 2 A4 l'exclut du menu du calque comme « sans moteur » | Rétablir l'entrée « Inverser » au menu d'options (chemin de l'ajustement, appliqué d'un coup, un pas d'annulation) | P2 | S |

## 7. Texte

Texte plein, ré-édition après « Terminé », vectorisation propre (FdR P5), barre compagnon et feuille Style (UI 4 §5)
sont couverts. Restent :

| # | Procreate (§ du relevé) | État dans Encre (preuve) | Ce qu'il faut faire | P | Effort |
|---|---|---|---|---|---|
| TX1 | *iOS System Fonts* : ~100 polices du système dans la liste (Rel.3 § Fonts) | Absent : 5 fontes DejaVu embarquées (`texte.ts:226-230`) + import ; aucun `queryLocalFonts` | Local Font Access API (Chrome, Edge) derrière son autorisation, liste fusionnée avec les polices importées ; ailleurs, l'import reste la voie, et c'est dit | P1 | S |
| TX2 | 26 *Procreate Fonts* libres, dont arabe, hindi, japonais, chinois, thaï (Rel.3 § Fonts) | Partiel : DejaVu réduit à ~230 caractères latins (`texte.ts:226`) | ~20 familles OFL (affiche, manuscrites, mono, pixel, écritures non latines), chargées à la demande | P2 | M |
| TX3 | *Orientation* verticale (Rel.3 § Attributes) | Absent : aucun champ d'orientation (`EtatTexte`, `texte.ts:85-111`) ; UI 4 §5.1 : « Vertical absent (non livré) » | Mise en page verticale dans `composer()` (colonnes de haut en bas, CJK droits, latins tournés) | P2 | M |

## 8. Guides (et QuickShape)

Les quatre guides, la symétrie, le Dessin assisté par calque (FdR P5 pour la perspective) et l'écran modal (UI 4 §4)
sont couverts. Restent :

| # | Procreate (§ du relevé) | État dans Encre (preuve) | Ce qu'il faut faire | P | Effort |
|---|---|---|---|---|---|
| GU1 | *Assisted Drawing* forcé par un déclencheur, même sur un calque non assisté (Rel.1 § Painting Gestures ; Rel.3 § Drawing Assist › Settings) | Absent : l'assistance est un état du calque (`assisted`, `layers.ts:45-52`), aucun modificateur | Touche maintenue (ou déclencheur IG6) = le trait s'accroche au guide courant, quel que soit le calque | P2 | S |
| GU2 | *Edit Shape* : bouton après le relâché, nœuds de la forme, étirement non uniforme, valider d'un tap (Rel.3 § QuickShape › Edit QuickShape, Edit Shape, Transform, Commit) | Absent et écrit comme reporté : « L'étirement non uniforme viendra avec le mode Edit Shape, qui est la part reportée de cette tranche » (`main.ts:18330`) ; pendant le maintien, seules l'échelle et la rotation (⇧) existent | À la conversion, pastille « Modifier la forme » ; nœuds sur les sommets (polygones), les axes (ellipse), les bouts (ligne, arc) ; glisser la forme = échelle uniforme ; tap ailleurs = valider ; un pas d'annulation | P1 | M |
| GU3 | QuickShape déclenché sur le DERNIER trait (méthodes autres que *Draw and Hold*, second déclenchement = forme parfaite) (Rel.1 § Gesture Controls › QuickShape) | Absent : maintien seul (`quickshape.ts`, seuils `index.html` ~4818-4842) | Raccourci et action de QuickMenu « QuickShape » qui convertissent le dernier trait posé ; un second appui = forme parfaite | P2 | S |

## 9. Page Assist

| # | Procreate (§ du relevé) | État dans Encre (preuve) | Ce qu'il faut faire | P | Effort |
|---|---|---|---|---|---|
| PA1 | Page Assist : calques = pages, *Timeline* de vignettes, *New Page*, *Next/Previous Page* (QuickMenu), *Duplicate/Delete*, *Background Page*, déplacer, pages à calques (groupes), ouverture automatique d'un PDF (Rel.3 § Page Assist ; Rel.1 § Canvas) | Absent (comparatif 5 §3) ; aucun item au plan | Adapté et moins cher qu'il n'y paraît : bascule « Pages » où chaque calque (ou groupe) est montré seul — le Solo existe —, bande de vignettes en bas — les vignettes de calques existent —, page suivante/précédente (flèches, QuickMenu), nouvelle, dupliquer, supprimer, réordonner, page de fond toujours visible ; le cadre d'export tient lieu de format de page. Export PDF multipage = AP1, import PDF = GA2 | P2 | M |

## 10. Sélections

Cinq modes, booléens, Inverser, Copier vers un calque, hachures (UI 4 §2.2), Enregistrer/Charger et rechargement de
la dernière sélection (UI 4 §2.3), Sélectionner le contenu, visibilité du masque : faits ou prévus. Restent :

| # | Procreate (§ du relevé) | État dans Encre (preuve) | Ce qu'il faut faire | P | Effort |
|---|---|---|---|---|---|
| SE1 | Une sélection active **protège le reste** : peindre, estomper, gommer, remplir, transformer, ajuster n'agit que DEDANS ; la sélection reste active quand on prend un autre outil (Rel.4 § Interface and Gestures › Gestures, Commit, Edit ; Rel.3 § Select) | Absent : une sélection = des traits pris (`hasSelection`, `main.ts:5686`) et changer d'outil la vide (`tools.ts:2064` : « muter l'outil — donc la sélection, via `clearSelection` ») ; FdR P3 (dégradé « dans une sélection ») et la spec remplissage (« Remplir la sélection », V2) y renvoient sans le construire | La frontière validée persiste sous les autres outils (signalée, retaper S = l'éditer) ; tout nouveau trait est coupé au polygone au relâché (le découpeur du lasso existe) et montré écrêté pendant le geste (à passer par la garde : chemin chaud) ; gomme, remplissage, dégradé et ajustements confinés de même | **P0** | L |
| SE2 | *Feather* qui adoucit réellement le bord (Rel.4 § Feather) | Partiel : n'adoucit que l'AFFICHAGE de la frontière (`index.html:4453-4461`) ; UI 4 §2.2 le renomme « Halo d'affichage » et réserve « Contour doux » à plus tard | Avec SE1 : rayon de fondu qui atténue les traits près de la frontière (plan de coupe antialiasé élargi du moteur `couverture`) et l'intensité des ajustements. Dépend de SE1 et de la phase I du moteur | P2 | M |
| SE3 | *Automatic* : sélection d'une RÉGION par tap et seuil, zone montrée en couleurs inversées (Rel.4 § Automatic) | Partiel : « Sélectionne des TRAITS, pas des régions » (`index.html:5403`), par distance de couleur ; divergence notée au comparatif 3 §2 | Réutiliser le noyau de détection du pot de peinture (spec remplissage T1 : masque rastérisé depuis le document, zone de la graine, frontière vectorisée) pour produire une sélection-RÉGION ; tap = ajoute une zone, maintien + glisser = seuil. Dépend de la spec remplissage et de SE1 | P2 | M |
| SE4 | *Undo and Redo* pendant le tracé d'une sélection (Rel.4 § Interface and Gestures) | Absent : aucun retrait de nœud ; ⌘Z est verrouillé pendant un geste (`gestureActive`) | ⌫ ou ⌘Z pendant un tracé polygonal ouvert = retirer le dernier nœud ; ⇧⌘Z le remet | P2 | S |

## 11. Transformations

Libre, Uniforme, Distort, Cisaillement, Retourner, 45°, magnétisme, nudge : faits ; Warp (FdR P5), barres à deux
étages, curseur Distance, saisie L/H et d'angle aux nœuds (UI 4 §3) : prévus. Restent :

| # | Procreate (§ du relevé) | État dans Encre (preuve) | Ce qu'il faut faire | P | Effort |
|---|---|---|---|---|---|
| TR1 | *Transform Button* : « sélectionne automatiquement tout le contenu du calque courant » (Rel.4 § Interface and Gestures) | Absent : `V` ouvre la barre sur l'outil lasso sans rien prendre (`tools.ts:2070`, `:3695`) — la « barre vide, faute de sélection » de UI 4 §3.1 | Entrer en Transformation sans sélection = prendre tout le calque actif (et les calques cochés, CA2), verrous respectés ; message si le calque est vide | **P0** | S |
| TR2 | *Scale Read-out* : L × H pendant l'étirement (Rel.4 § Interface and Gestures) | Absent : la pastille ne lit que l'angle (`showXformAngle`, `main.ts:15889-15912`) ; UI 4 §3.2 prévoit la SAISIE, pas la lecture | Pendant l'étirement, « 312 × 180 u » (et le %) près du nœud tiré, même pastille | P2 | S |
| TR3 | *Fit to Screen* du CONTENU, deux comportements selon le magnétisme (Rel.4 § Fit to Screen) | Absent : `F` recadre la CAMÉRA (`fitToInk`, `main.ts:7396`) ; UI 4 §3.1 remplace le bouton par « Cadrer » (la vue) | Bouton qui met la sélection à l'échelle de la vue courante, ratio gardé (magnétisme : couvrir ; sinon : contenir) | P2 | S |
| TR4 | Gestes de la boîte : pincer DEDANS = échelle du contenu depuis le centre, dehors = la vue ; tap hors de la boîte = pousser ; maintien d'un coin en Libre = Distort momentané (Rel.4 § Gestures — Move/Scale/Nudge ; Quick Scale ; Distort) | Partiel : nudge au clavier seulement (`nudgeSelection`, `main.ts` ~2926) ; ⇧ bascule Uniforme | Pincement (trackpad, tactile) dans la boîte = échelle du contenu ; tap hors de la boîte = un cran vers ce côté (cran ∝ zoom) ; maintien d'un coin = Distort tant qu'on tient | P2 | S |
| TR5 | *Distort* fidèle à la perspective (Rel.4 § Distort, Shear) | Partiel : limite écrite — la largeur du trait ne suit pas la perspective, dérive mesurée jusqu'à 308 px (`main.ts` ~16109-16115, infobulle `index.html` ~5495) ; noté au comparatif 3 §3 | Appliquer l'homographie à la largeur locale (jacobien au point) au bakage des points, au lieu de l'affine tangente | P2 | M |
| TR6 | *Interpolation* Plus proche / Bilinéaire / Bicubique (Rel.4 § Interpolation) | Sans objet sur les traits ; nécessaire dès que les calques-images de P4 existeront | Sélecteur d'interpolation quand la sélection contient un calque-image ; transformation non destructive (image source gardée, rééchantillonnage au rendu seulement) | P2 | S |

## 12. Ajustements

Onze effets sur treize faits ; Liquify et Clone en FdR P3 ; bande de valeur, panneau bas, croix d'actions, libellés
français, A34 et A26 en UI 4 §1 et FdR P0/P6. Reste :

| # | Procreate (§ du relevé) | État dans Encre (preuve) | Ce qu'il faut faire | P | Effort |
|---|---|---|---|---|---|
| AJ1 | *Gradient Library* : enregistrer ses dégradés, renommer, dupliquer, supprimer, réordonner, *Restore defaults*, balayer = aperçu en cycle (Rel.4 § Gradient Map) | Partiel : 8 préréglages en dur (`ajust.ts:730`), dégradé personnel non sauvegardé (aucun `localStorage` dans `ajust.ts`) ; UI 4 §1.3 prévoit « + » et l'édition, pas la gestion | Bibliothèque persistée comme les palettes, avec les six opérations et l'aperçu au balayage | P2 | S |

---

## Annexe A — reportés « après la V1 » par une spec, alors que le périmètre V1 les inclut (non comptés)

| Fonction Procreate | Où c'est reporté | Remarque |
|---|---|---|
| *Color Fill* d'une sélection (« Remplir la sélection ») (Rel.4 § Color Fill) | spec remplissage § 4 « Après (V2) » | « presque gratuit après T2-T3 » selon la spec elle-même ; lié à SE1 |
| *Recolor* au curseur de bavure (Rel.2 § Recolor) | spec remplissage § 4 « Après (V2) » | réutilise le même noyau de détection |
| *ColorDrop with Hover* (Rel.2 § Colors Interface) | spec remplissage § 4 « Après (V2) » | dépend du survol Wacom (P6 bis) |
| Découpe partielle d'un aplat (lasso, ciseaux, gomme destructive) | spec remplissage § 3.7 et § 4, arbitrage Clipper2 | sans elle, un aplat ne se retouche qu'entier |
| *Wet Mix* au-delà de Charge / Dilution / Attaque (Pull, Grade, Blur, Blur Jitter) | spec moteur § 4, phase IV (R8 « le reste suit R6 ») | suspendu au banc d'arrêt du doigt (R6) |

## Annexe B — couvert ailleurs, donc absent de cette liste (pour prouver l'exhaustivité)

Presse-papiers réel, Copier tout, miroir du canvas (FdR P5) · masque de calque, Layer Select, actions en lot, Warp,
texte plein et ré-éditable, perspective assistée, dossiers de repères et Présentations, dossiers/piles/sélection
multiple/aperçu de Galerie, PSD (P5) · pot de peinture, SwatchDrop, seuil, Continuer à remplir, calque de référence,
outil dégradé, Liquify, Clone, import `.swatches` et palette depuis une image (P3, spec remplissage) · calque-image,
glisser-déposer d'images, fenêtre de référence flottante pour une image (P4) · tout le Brush Studio, bibliothèque,
import `.brush`/`.abr`, doigt, gomme douce, Dual Brush, contour de pointe, lissage de pression, saisie numérique,
Annuler du Studio (P1, P2, spec moteur, UI 1) · refonte de chaque panneau, notification d'annulation, indicateur de
zoom, Pression et lissage global, Contrôles gestuels par fonction, pipette au maintien, touche O, profils de guides,
écran des guides, barres Sélection/Transformation, hachures, rechargement de sélection (P6, UI 1-4) · CMJN/ICC/P3,
PWA, survol du stylet, FacePaint, outils à ancres, équivalents de squeeze/Scribble/widgets (P6 bis).

**Sans objet sur un canvas infini vectoriel** (vérifié, non compté) : Crop & Resize, DPI, Resample, tailles de canvas
prédéfinies, plafond de calques selon la taille, *Rasterize* du texte, pause/purge du time-lapse (le rejeu est
reconstruit), *Simplified Undos*, *Fit Canvas Inside Interface*, stockage iCloud et migration 5.4 des brosses, liens
d'aide/communauté/achats. **Divergences assumées et documentées** (non comptées) : Espace = pan (QuickMenu sur `q`),
⌘A = tout sélectionner (Procreate : Copier tout), rejeu reconstruit sans interrupteur d'enregistrement, référence
ancrée au monde. **Hors périmètre V1** : Animation Assist et tous les exports animés (GIF/PNG/MP4/HEVC de *Share
Layers* compris), peinture 3D, Materials, grain 3D.

## Impossible sur le web — et l'équivalent proposé

| Procreate | Pourquoi aucune API web ne le permet | Équivalent proposé |
|---|---|---|
| *Squeeze* (Apple Pencil Pro) | aucun événement exposé au navigateur | bouton latéral du stylet (IG2), touche maintenue, clic droit |
| *Double-tap* (Apple Pencil 2) | idem | bouton latéral du stylet (IG2) |
| *Barrel roll* | `twist` n'existe qu'avec un Wacom Art Pen (Chrome) ; rien sur iPad | `twist` quand il est là (spec moteur) ; sinon orientation liée à la direction du trait ou à une touche |
| *Scribble* | service d'écriture d'iPadOS | il marche seul dans les champs HTML natifs sous Safari iPad : règle « jamais de champ dessiné à la main, toujours un `<input>` » ; Windows Ink ailleurs |
| *Widgets* de l'écran d'accueil | aucune API | PWA installée (P6 bis) avec raccourcis de manifeste « Reprendre le dernier document », « Nouveau document » |
| Pincer ou glisser **en survol** (*Hover Gestures*) | pas de multi-touch pendant qu'un stylet survole | IG4 : touche + glisser, avec le contour de pointe |
| Retour haptique (squeeze, Layer Select) | `navigator.vibrate` absent sur iPad et Mac | retour visuel, son optionnel (IG13) |
| Réglages iPadOS (*Advanced Settings*, langue, autorisations, *Tap Assistance* système) | l'app n'a pas accès aux Réglages | tout dans les Préférences de l'app (AP9, IG14) |
| Fichiers / iCloud / AirDrop (brosses, polices, stockage, *Open Recent*) | pas de système de fichiers iOS | import/export, glisser-déposer (GA8), dossier synchronisé via File System Access API (Chrome), Web Share (GA9) |
| Glisser multi-doigts (ramasser un élément, en taper d'autres d'un second doigt, naviguer en le tenant) | une souris n'a qu'un pointeur | sélection multiple (⌘/⇧-clic) puis un seul glisser (BR4), menus « Envoyer vers… » (CA5) |
| *Project Canvas* par AirPlay | pas de sortie vidéo | seconde fenêtre (IG15) |
| FacePaint (ARKit, TrueDepth) | pas d'ARKit | suivi de visage par la caméra (P6 bis) |
| Raccourcis réservés au navigateur (⌘W, ⌘H, ⌘M, ⌘Q, fenêtrage 🌐) | non interceptables | écriture immédiate avant fermeture (acquis de l'étape 1) ; alias pour le reste |
| Time-lapse HEVC à canal alpha | pas d'encodeur HEVC alpha fiable | WebM VP9 alpha (AP6) |
| Dictée et emoji (🌐D, 🌐E) | fournis par l'OS | natifs dans les champs de texte |
| Dessiner sous VoiceOver | Procreate l'interdit aussi ; un canvas WebGL n'a pas d'arbre d'accessibilité | chrome ARIA (existant), compagnon à pointeur unique (IG12) |
