# UI/UX comparée — 3. Actions, Préférences, Galerie, barres et retours visuels

> Étude du 30/09/2026 (lecture seule, aucun fichier de `src/` ni d'`index.html` touché). Référence de mesure : écran
> **1320 × 840 à 1×** (MacBook Air de Reda). Abréviations : `P:` = `docs/procreate-handbook/photos/`, `E:` =
> `.atelier/ui-encre/`. Les couleurs Procreate citées sont **mesurées** au pixel sur les captures (`magick … %[pixel]`).
> Le calendrier reste celui de Reda : le CAP actuel interdit refactor et nouvel outil avant les testeurs (sauf P1/P4 bis/P2
> validés) ; seules les lignes **P0** sont compatibles avec l'atelier en cours. Tout ce qui touche au pointeur passe par
> `docs/protocole-modif.md` + garde bloquante. **Les `id` existants restent** (les bancs et le pilote les visent).

## Résumé (12 lignes)

1. Notre barre du haut porte **16 boutons** là où Procreate en porte 10, dans un ordre différent (Galerie · Repères · Guides · Texte · Actions…) : la mémoire musculaire Procreate (Galerie · Actions · Ajustements · Sélection · Transformation) est cassée.
2. La barre latérale est proche (taille, carré, opacité, ↶ ↷) mais son **carré ouvre le Studio** alors que chez Procreate il est la **pipette** ; les lettres « T / O » n'existent pas chez eux.
3. Le menu Actions a **4 onglets texte** (Partager, Préférences, Information, Aide) contre **6 onglets icônes** (Ajouter, Canvas, Partager, Vidéo, Préférences, Aide) — pas de titre « Actions », pas d'onglet Ajouter/Canvas/Vidéo.
4. Écart de **nature** le plus fort : Procreate = **listes de rangées** (une action, un interrupteur ou une valeur par ligne, zéro paragraphe) ; nous = **formulaires + notes** (≈ 11 paragraphes dans Partager, 3 écrans de défilement).
5. Nos titres de section (`.pop-titre`, 22 px) sont **plus gros** que le titre de panneau Procreate (« Actions » ≈ 20 px) : la hiérarchie est inversée.
6. Préférences : segments et `<select>` au lieu d'interrupteurs ; **pas de sous-pages** ; pas de « Pression et lissage » global (courbe d'app à 6 nœuds) ni d'écran plein « Contrôles gestuels ».
7. Information (paragraphes) doit devenir un **écran plein « Infos du canvas »** (rail gauche + tableau label/valeur), rangé sous l'onglet Canvas comme chez Procreate.
8. La Galerie est une **modale de 880 px posée sur le dessin**, cartes encadrées à 3 boutons ; Procreate = **écran plein**, vignettes nues, actions au balayage, sélection multiple, piles, aperçu plein écran.
9. Le QuickMenu est fidèle sur le fond (6 secteurs, tap/relâché, appui long) mais ses secteurs sont des **tuiles 92 × 52** au lieu de pilules larges, et le catalogue compte ~20 actions contre 59.
10. Retours visuels : nos toasts sont excellents sur le fond (atelier `ux.md`) mais **aucune notification d'annulation** et **aucun indicateur de zoom** hors overlay de debug — critique sur un canvas qui descend à ×10¹².
11. À garder tel quel, parce que c'est propre au canvas infini : Repères, zoom profond, pastille de rotation, copie de secours, avertissement de persistance, bandeaux « sans sauvegarde » / pilotage.
12. **P0** : titre obsolète du bouton Actions, Doigt « à venir » masqué. **P1** : coquille Actions en rangées, Partager en liste de formats, HUD de vue, notification d'undo, barre du haut réordonnée, Galerie plein écran, Pression et lissage.

## Principes visuels Procreate constatés (sur les captures)

- **L'œuvre d'abord** : matériau charbon translucide + flou pour barres et popovers ; écrans pleins opaques (#1E1E1E mesuré, Canvas Info ; Galerie #212121, en-tête #1C1C1C) seulement quand on quitte le dessin.
- **Popover ancré** sous son bouton avec une **flèche** (P:actions/actions-interface/03) ; largeur ≈ 28 % de l'écran ; aucun défilement dans les cas courants.
- **Trois niveaux typographiques seulement** : titre de panneau gras (~20 px), rangée régulière (~14–15 px), légende/valeur grise (~10–12 px). Les titres de section (« Share Image ») sont **petits et gras**, pas grands.
- **Rangées pleine largeur ≈ 42 px**, groupées en blocs séparés par un espace ; à droite : interrupteur iOS, valeur grise (« Canvas », « 0.65s ») ou rien. Curseurs fins intégrés dans la rangée, valeur alignée à droite (P:actions/actions-preferences/01).
- **Zéro paragraphe** dans un panneau ; une seule ligne d'aide grise sous un réglage, et seulement dans les écrans pleins (« A finger will always smudge », P:actions/actions-preferences/05).
- **Désactivé = atténué, jamais caché** (« Paste », « Edit Drawing Guide » grisés — P:actions/actions-add/01, actions-canvas/02).
- **Profondeur par poussée** : sous-page dans le même popover avec « ‹ » (Pressure & Smoothing, P:actions/actions-preferences/04) ; réglage lourd = **écran plein** rail gauche + contenu centré + « Cancel / Done » (P:actions/actions-canvas/14-18, gallery/gallery-create/06).
- **Trois couleurs à sens fixe** : bleu = état actif/sélection (#3076F2 mesuré sur la rangée active) ; **orange = valider un écran plein** (« Done »/« Create », #EBA243 mesuré, texte sombre) ; rouge = détruire (« Delete »).
- **Icônes monochromes, état actif = icône bleue sans fond** ; panneau ouvert = pastille bleue pleine (clé à molette, P:interface-gestures/interface/02).
- **Fenêtres flottantes déplaçables** à poignée + croix (Reference, Copy & Paste — P:actions/actions-canvas/06, interface-gestures/copypaste/01) ; bulle de valeur **à côté de la barre latérale** avec aperçu de brosse (« Size 25% ＋ », P:interface-gestures/gestures/15 et 23).

## Jetons (thème sombre existant)

Réutiliser `--charbon`, `--charbon-plein`, `--flou`, `--voile-repos/appui/fort`, `--separateur`, `--texte`, `--texte-doux`, `--accent`, `--accent-appui`, `--danger`, `--rayon`, `--rayon-petit`. **Nouveaux** : `--valider: #eba243` (+ `--sur-valider: #1c1c1f`, contraste ≈ 9:1) — ne PAS réutiliser `--refus` (autre sens) ; `--rangee-h: 40px` ; `--titre-panneau: 1.25rem/700` ; `--titre-section: 0.75rem/600`. Mode clair : `--valider` inchangé, `--sur-valider` inchangé.

---

## 1. Barre du haut

**Procreate** (P:actions/actions-interface/01, interface-gestures/interface/02) — ≈ 36 px à l'échelle 840 ; à gauche « Gallery » (texte) puis 4 icônes : Actions, Ajustements, Sélection, Transformation ; « ••• » centré ; à droite Pinceau, Doigt, Gomme, Calques, pastille couleur. Actif = icône bleue ; panneau ouvert = rond bleu plein.
**Encre** (E:00-ecran-principal.png ; `index.html` `#topbar`) — 44 px, gauche : Galerie (texte, grisé en banc) · Repères · Guides · Texte ┃ Actions · Ajustements · Sélection · Transformation · Ciseaux · Cutter ; « ••• » ; droite : Brosse · Doigt (**grisé « à venir »**) · Gomme ┃ Calques · Couleur (34 px cerclée). Le `title` de la clé dit encore « Actions — partager (export PNG / JPEG) » : **faux depuis la T7/T9**.
**Écart** — ordre et densité (6 boutons de plus à gauche, dont 2 outils de découpe) ; un outil mort visible (U10) ; nom accessible obsolète.
**Spec** — garder 44 px, boutons 40 × 34, glyphes 24 px, pas de 14 px (mesures T9, pas relitigées).
```
[Galerie] 🔧 ✦ S ➚ │ ⌖ ⟷ T                    •••                    ✎ ⌫ │ ▣ ●
 Procreate, dans SON ordre │ bloc « canvas infini »                 outils │ panneaux
```
- Ordre gauche = Procreate exact : Galerie · Actions · Ajustements · Sélection · Transformation, puis filet `.sep`, puis le **bloc propre à Encre** : Repères · Guides · Texte (ils posent dans le MONDE ; les laisser visibles est un choix de canvas infini, Procreate range Texte/Guides dans Actions).
- Ciseaux et Cutter quittent la barre haute pour la **barre de l'outil Sélection** (groupe « Découper » après Lasso/Polygonal/Rectangle/Ellipse), mêmes `id`. Arbitrage Reda (ils y sont « outils de sélection au sens du posé », commentaire d'`index.html`).
- Doigt : **masqué** tant qu'il n'existe pas (principe 6 d'`ux.md`), réapparaît derrière « Expérimental » dans Préférences.
- `title` de la clé : « Actions — ajouter, canvas, partager, vidéo, préférences, aide (⌘K) » ; ajouter le raccourci `⌘K` (Procreate).
- Accessibilité : `role="toolbar"` + `aria-label="Outils"` sur `#topbar` (conteneur, conforme à la doctrine `aria-label` d'`index.html`) ; flèches ←/→ entre boutons.
**Priorité** — titre + Doigt masqué : **P0 · S**. Réordonnancement : **P1 · S** (dép. : bancs qui cliquent par position — aucun trouvé, ils visent les `id`). Ciseaux/Cutter dans la barre Sélection : **P2 · S**, arbitrage Reda.

## 2. Barre latérale (taille, carré, opacité, annuler)

**Procreate** (P:interface-gestures/interface/02, gestures/15, gestures/23) — collée au bord, sans libellé ; curseur taille (haut), **carré Modify = pipette** au tap, curseur opacité, ↶ ↷ en bas ; glisser un curseur ouvre à côté une bulle « Size 25% ＋ » avec **aperçu de la brosse** ; éloigner le doigt = réglage fin ; hauteur réglable.
**Encre** (E:00 ; `#sidebar`) — 40 px, `left: 8px`, centrée ; « T », curseur 30 × 120, carré = **Studio de brosse**, curseur, « O », puis 3 bascules propres à Encre (Verrou d'épaisseur `k`, Mode ligne `A`, Accrocher), filet, ↶ ↷ (rafale). Pastille de valeur texte à droite pendant le glissement. Pipette = ⌥+clic.
**Écart** — sens du carré ; lettres « T/O » ; bulle sans aperçu ; pas de réglage fin.
**Spec** — retirer « T » et « O » (la bulle nomme la valeur) ; bulle 150 × 96 à `sidebar.right + 10px`, alignée sur le pouce : ligne 1 « Taille 24 px » / « Opacité 50 % » 13 px/500, dessous un tampon de la brosse 120 × 48 dessiné une fois par changement de valeur (hors chemin chaud) ; le « ＋ » de préréglage attend la vague brosses. Carré : **tap = pipette** (état `.pipette` existe déjà), **appui long = Studio** — ou garder le Studio : **arbitrage Reda**. Réglage fin : pendant le glissement, chaque 40 px d'écart horizontal divise le pas par 2 (4 paliers). Les 3 bascules Encre restent, sous un filet, glyphes 22 px ; actif = pastille `--accent`.
**Priorité** — lettres + bulle texte : **P1 · S** ; carré = pipette : **P1 · S** (arbitrage) ; aperçu de brosse : **P2 · M** (dép. rendu d'un tampon hors écran) ; réglage fin : **P2 · S**.

## 3. Menu Actions — la coquille

**Procreate** (P:actions/actions-interface/03, actions-add/01, actions-preferences/01-02) — popover ≈ 28 % de large, **flèche** vers la clé ; titre « Actions » gras ; rangée de **6 icônes à légende** (Add, Canvas, Share, Video, Prefs, Help ; 3D contextuel), actif = icône + légende bleues **sans fond** ; puis blocs de rangées.
**Encre** (E:06-actions.png) — popover 280 px (`left: 10px`, `top: 52px`), pas de titre, onglets texte en contrôle segmenté (actif = pastille `--accent-appui`), contenu défilant.
**Écart** — structure d'onglets, absence de titre et de flèche, défilement.
**Spec**
```
      ▲ (flèche 10 px sous la clé)
┌──────────── 320 px ────────────┐
│ Actions                         │ 20 px/700, marge 14/16
│  ⊞      ▭      ⇪     ▶    ◐   ? │ 6 × 48 px, glyphe 22, légende 10 px/500
│ Ajouter Canvas Partager Vidéo Préférences Aide
│ ┌─────────────────────────────┐ │ bloc : fond --voile-repos, rayon 10
│ │ Rangée                    › │ │ 40 px, 14 px/400, filet --separateur
│ └─────────────────────────────┘ │ 10 px entre blocs
└─────────────────────────────────┘ max-height 100vh − 68, seul le corps défile
```
- Rangée : action (texte `--texte`), **interrupteur** 44 × 26 (`role="switch"`, actif `--accent`, repos `--voile-fort`), **valeur** grise à droite (13 px `--texte-doux`) + chevron « › » s'il y a une sous-page. Titre de section : 12 px/600 au-dessus d'un bloc. Aide : **au plus une ligne** 11 px `--texte-doux` en pied de bloc ; les paragraphes actuels vont dans l'Aide (§3.6) ou un « ⓘ » qui les déplie.
- Sous-page : même popover, en-tête « ‹ » (`--accent`) + titre 20 px/700 ; Échap = remonter d'un niveau, second Échap = fermer (règle « Échap sort toujours » d'`ux.md`) ; focus posé sur « ‹ ».
- Icônes : SVG originaux 22 px (carré+plus, cadre, boîte+flèche, triangle, interrupteur, « ? » cerclé) — jamais d'asset Procreate.
- Accessibilité : `role="tablist"` conservé, **légende visible = nom accessible** (pas de `title`), ←/→ entre onglets, Origine/Fin ; `aria-controls` inchangés (`hub-vue-*`). Ouverture : reste sur **Partager** (décision T1, `exporter.ts:1112`).
**Priorité** — **P1 · M** (dép. : `prefs.ts` `HubVue` passe de 4 à 6 vues ; bancs `hub-tab-*` gardés, `hub-tab-info` redirigé vers Canvas).

### 3.1 Ajouter
**Procreate** (P:actions/actions-add/01-05) — bloc 1 : Insert a file, Insert a photo, Take a photo, Add text ; bloc 2 : Cut, Copy, Copy canvas, Paste (grisé si vide) ; balayer une rangée à gauche révèle la variante « privée » (exclue des aperçus et exports).
**Encre** — n'existe pas ; ses morceaux sont épars : Texte (barre haute), Référence et Importer .encre (dans Partager), Copier/Couper (barre de sélection, vers un nouveau calque).
**Spec** — bloc 1 : « Ajouter du texte » · « Image de référence… » · « Ouvrir un document .encre… » ; bloc 2 : « Copier la sélection » · « Couper la sélection » (atténués sans sélection, `title` « Sélectionne d'abord des traits (S) »). Pas de « Coller » ni « Prendre une photo » tant qu'ils n'existent pas (principe 6). Notre **référence est déjà « privée »** par nature (jamais exportée) : le dire en pied de bloc, une ligne.
**Priorité** — **P1 · S** (déplacement de boutons existants, `id` conservés : `tx-ajouter`, `ref-importer`, `exp-import`).

### 3.2 Canvas (+ écran plein « Infos du canvas »)
**Procreate** (P:actions/actions-canvas/02, 04, 05, 06-10, 14-18) — Crop & Resize ; interrupteurs Animation Assist, Page Assist, Drawing Guide (+ « Edit Drawing Guide » grisé si éteint), Reference ; Flip horizontal/vertical ; Canvas information → écran plein : rail gauche (About this artwork, Dimensions, Layers, Color profile, Video settings, Statistics ; actif = rangée bleue pleine), titre « Untitled Artwork » centré, « Cancel » + « Done » orange, tableau label à gauche / valeur à droite.
**Encre** (E:06-actions--information.png) — onglet Information : « Ce document », « Contenu », « Étendue de l'encre » en paragraphes, « Copier le diagnostic », « À propos ». Pas de retournement de vue. Guides et Référence ailleurs.
**Écart** — pas d'onglet Canvas ; infos en prose ; pas de Flip (le « révélateur de défauts de composition »).
**Spec (onglet)** — bloc 1 (propre au canvas infini) : « Ajuster à l'encre » `F` · « Redresser la vue » `⇧R` · « Repères › » ; bloc 2 : interrupteur « Guide de dessin » + « Modifier le guide » (atténué si éteint) · interrupteur « Référence » + « Ajuster la référence » ; bloc 3 : « Retourner la vue horizontalement » · « … verticalement » (état affiché par interrupteur : c'est un mode de VUE, le dessin ne bouge pas) ; bloc 4 : « Thème du papier › » · « Infos du canvas ». Pas de Crop & Resize : l'équivalent infini est le **cadre d'export** (Partager).
**Spec (écran plein)** — fond `--charbon-plein`, en-tête 56 px : titre du document 17 px/600 centré (éditable au clic), à droite « Terminé » pilule `--valider` 72 × 30 ; rail 260 px, rangées 36 px (glyphe 18 + 14 px), actif = pilule `--accent` rayon 10 ; colonne 560 px centrée, rangées 36 px sur `#252525`-équivalent `--voile-repos`, label gauche / valeur droite 13 px chiffres tabulaires.
- **À propos** : Nom · Créé le · Modifié le · Version de l'app · « Copier le diagnostic ».
- **Étendue** : Largeur / Hauteur de l'encre (u) · Équivalent A4 · **Zoom le plus profond du document** (×10ⁿ) · Repères (nombre). *Propre à Encre.*
- **Calques** : Calques · Groupes · Verrous alpha · Calques masqués.
- **Statistiques** : Traits vivants · Traits effacés (annulables) · Calculé en X ms le JJ/MM hh:mm (leçon n°78 : un chiffre dit quand).
- **Stockage** : Taille sur le disque · « Stockage persistant : oui / non — le navigateur peut effacer » (honnêteté reprise de la Galerie).
**Priorité** — onglet : **P1 · S** ; écran plein : **P2 · M** ; Retourner la vue : **P2 · M** (dép. `camera.ts` — miroir de la matrice, hit-test, pipette, export = vue non retournée ; garde bloquante).

### 3.3 Partager
**Procreate** (P:actions/actions-share/01) — titre de section « Share Image » puis une rangée par format (Procreate, PSD, PDF, JPEG, PNG, TIFF) ; « Share Layers » (PDF, PNG Files, GIF/PNG/MP4/HEVC animés). Un tap = export direct (sous-options seulement si le format en a : qualité PDF/JPEG).
**Encre** (E:06-actions--partager.png) — formulaire : Cadre, « Choisir une région… », Format (PNG/JPEG/SVG/PDF), Taille, dpi, Fond, Qualité, ligne de lecture « 2 640 × 1 680 px — 16,9 Mo… », bouton « Exporter », note ; puis Rejeu vidéo, Document (.encre), Référence, 4 notes longues.
**Écart** — le formulaire exige 4 choix avant d'exporter ; Vidéo, Document et Référence n'y ont pas leur place.
**Spec** — section « Partager le document » : « Encre (.encre) — tout, calques et caméra ». Section « Partager l'image » : PNG · JPEG · SVG (vectoriel) · PDF (vectoriel) ; chaque rangée → sous-page du format :
```
‹ PNG
 Cadre    [Vue | Tout le dessin | Région… | Sélection]   segments, défaut Vue
 Taille   ×1  ×2  ×4                                     segments
 Fond du papier                                  (●)     interrupteur
 2 640 × 1 680 px · 16,9 Mo                              ligne de lecture 11 px
 [          Exporter          ]                          38 px --accent-appui
```
(Région… arme le cadre existant `#region` ; dpi et Qualité seulement dans PDF/JPEG ; « Sélection » atténué sans sélection). Les 4 notes → Aide. Dépôt d'un `.encre` sur le panneau : conservé.
**Priorité** — **P1 · M** (dép. `exporter.ts` ; `exp-go`, `exp-cadre`, `exp-format` conservés, le format devient implicite par sous-page).

### 3.4 Vidéo
**Procreate** (P:actions/actions-video/01, 03) — 3 rangées : « Time-lapse Replay », interrupteur « Time-lapse Recording », « Export time-lapse video » (Complet / 30 s) ; relecture plein écran avec minuteur et « Done » orange, glisser = défiler.
**Encre** — « Rejeu vidéo » dans Partager : durée, ligne de lecture, « Rejouer et enregistrer (.webm) », long paragraphe (reconstruction, pas enregistrement).
**Spec** — onglet Vidéo : « Rejouer » (plein écran, sans fichier — c'est le **P2 rejeu animé** validé le 29/09) · « Exporter le rejeu (.webm) › » (sous-page : Durée 30 s / 60 s / Complet, ligne de lecture, bouton). Pied de bloc, une ligne : « Reconstruit ton dessin trait par trait — rien n'est filmé pendant que tu dessines. » Pas d'interrupteur d'enregistrement : il n'y a rien à enregistrer (chemin pointeur→pixel intact), et c'est une différence **à assumer**.
**Priorité** — onglet + déplacement : **P1 · S** ; « Rejouer » sans export : dépend de P2 (plan de séance 2).

### 3.5 Préférences (+ Pression et lissage, + Contrôles gestuels)
**Procreate** (P:actions/actions-preferences/01-02, interface-gestures/interface/04) — rangées : Light interface ⏻ · Right-hand interface ⏻ · Brush scaling « Canvas » · Project canvas ⏻ · Brush cursor ⏻ · Advanced cursor settings (grisé si curseur éteint) ‖ Store brushes in iCloud ⏻ ‖ **Pressure and Smoothing ›** · **Gesture controls ›** ‖ Rapid undo delay 0.65s (curseur) · Selection mask visibility 25.0 % ‖ Size & Opacity sidebar ⏻. Sous-page Pression (P:actions/actions-preferences/04, interface-gestures/accessibility/06) : Stabilization, Motion Filtering, Motion Filtering Expression (curseurs, « None » à droite), Tip Attachment ⏻, **graphe App Pressure Sensitivity** (6 nœuds), « Reset all ». Contrôles gestuels (P:actions/actions-preferences/05-10) : écran plein, rail gauche par FONCTION (Smudge, Erase, Assisted Drawing, Eyedropper, QuickShape, QuickMenu, Full Screen, Clear Layer, Copy & Paste, Layer Select, Hover, General), à droite « Customize … » : une rangée par déclencheur (titre 14 px + ligne grise), interrupteur, curseur « Delay 0.40s », conflit = icône jaune, fermeture = rond bleu coché.
**Encre** (E:06-actions--preferences.png ; `prefs.ts`) — 8 blocs en segments/`<select>` avec 9 notes : Apparence (Auto/Sombre/Clair/Papier), Main (Droitier/Gaucher), Barre de sélection (Deux barres/Modal unique), Accessibilité (taille du texte, nom de couleur), Gestes (tap 2-5 doigts en `<select>`, frotter 3 doigts, durée du tap, conflits en texte), Entrée (rafale 350 ms), QuickShape (Actif/Inactif, maintien, tremblement), Valeurs d'usine. Courbe de pression : **par brosse** seulement (Studio).
**Spec (page)** — blocs de rangées, dans cet ordre :
1. « Apparence › » valeur « Sombre » (sous-page à 4 choix cochés : Auto, Sombre, Clair, Suivre le papier) · interrupteur « Barre latérale à droite (gaucher) » · interrupteur « Barre latérale » (masquer taille/opacité, Procreate « Size & Opacity sidebar »).
2. « Pression et lissage › » · « Contrôles gestuels › ».
3. « Délai d'annulation rapide » curseur, valeur « 0,35 s » (plancher 0,20 s affiché tel quel) · « Visibilité du masque de sélection » → rangée « › » vers `#sel-reglages` existant.
4. « Accessibilité › » (Taille du texte 100 %, Annoncer le nom de la couleur ⏻) · « Barre de sélection classique » ⏻ · « Expérimental › » (Doigt, futur).
5. « Réinitialiser les préférences » (texte `--danger`, confirmation en deux temps comme la Galerie).
**Spec (Pression et lissage)** — sous-page, curseurs 40 px valeur à droite (« Aucun », « 20 % ») : Stabilisation · Filtrage du mouvement · Expression du filtrage (atténué si filtrage = 0) · « Attache de la pointe » ⏻ ; titre de section « Sensibilité à la pression » + graphe **288 × 288** (fond `--fond-graphe`, grille 4 × 4 `--separateur`, trait `--trait-graphe` 1,5 px, nœuds 12 px cerclés `--cerne-noeud`, 2 à 6 nœuds, tap sur la courbe = ajouter, glisser hors du graphe = retirer) ; « Tout réinitialiser ». La courbe d'app s'applique **avant** la courbe de la brosse, via une table de 256 valeurs recalculée au relâché d'un nœud (O(1) par point, rien dans le chemin chaud). Tablette Wacom de Reda = premier juge.
**Spec (Contrôles gestuels)** — écran plein comme §3.2 (rail 260, fermeture = rond `--accent` 28 px coché en haut à droite). Rail par fonction : Annuler · Rétablir · Vider le calque · Plein écran · Pipette · QuickMenu · QuickShape · Général. Page : « Personnaliser : Annuler », rangées 52 px « Tap à 2 doigts » / ligne grise « Toucher l'écran avec deux doigts annule » + interrupteur ; curseurs « Durée max d'un tap 350 ms », « Maintien avant cristallisation 1 000 ms », « Tremblement toléré 3 px écran ». **Notre modèle indexé par déclencheur colle exactement à la règle Procreate** « un déclencheur, une fonction » : activer « Tap à 3 doigts » sous Vider le calque l'éteint sous Rétablir, avec un ⚠ `--alerte` 14 px et la ligne « Retiré de Rétablir ». Pied de page : « Réinitialiser les gestes ». Les absences (double-tap Pencil, survol, compagnon à un doigt) : une ligne dans Général, pas une note par page.
**Priorité** — page en rangées : **P1 · M** ; Pression et lissage global : **P1 · M** (dép. `pressure.ts`, `stabilize.ts` ; garde bloquante ; banc Wacom) ; Contrôles gestuels plein écran : **P2 · M** (dép. `gestes.ts`) ; « Barre latérale » masquable : **P2 · S** ; curseur de brosse (§6) : **P2 · M**.

### 3.6 Aide
**Procreate** (P:actions/actions-help/01) — rangées-liens : Help Center, Talk to our team ‖ Community, Beginners Series ‖ Repeat brush upgrade, Remove backup, Send error report ‖ Download 3D pack, Advanced settings.
**Encre** (E:06-actions--aide.png) — « Se déplacer » et « Annuler » en prose, « Tous les raccourcis », note sur `?`.
**Spec** — bloc 1 : « Raccourcis clavier › » (`?`, ouvre `#aide`) · « Gestes › » (tableau geste → effet, 1 ligne chacun) · « Naviguer dans l'infini › » (Repères, zoom profond, Ajuster à l'encre — *propre à Encre*). Bloc 2 : « Copier le diagnostic » (depuis Information) · « Signaler un problème » (copie le diagnostic + ouvre le pupitre). Pied : « Encre Infinie · 8fe0580 · 30/09/2026 — 100 % local, rien ne quitte ce navigateur. » Les 13 notes retirées des autres onglets deviennent les sous-pages « En savoir plus » de l'Aide.
**Priorité** — **P1 · S**.

## 4. QuickMenu

**Procreate** (P:interface-gestures/quickmenu/01, 03, 05, 07) — 6 **pilules larges et basses** (≈ 3,4 : 1) en hexagone autour du doigt, charbon translucide, texte 11–12 px ; au centre, le nom du profil en gris (« Inking ») ; survol/choix = pilule bleue pleine ; appui long = popover « Set Action » (liste, rangée courante bleue) ; tap au centre = popover des profils (« ＋ »).
**Encre** (`#quickmenu`, `quickmenu.ts`) — touche `q`, **centre de l'écran** (choix documenté : pas de suivi du pointeur), tuiles 92 × 52 rayon 14, 11 px ; défauts ＋ Calque · Dupliquer · Fusionner · Vider · Désélectionner · Annuler ; ~20 actions ; appui long = liste `#qm-choix` ; profils écartés.
**Écart** — forme des secteurs, pas de libellé central, liste de réassignation non groupée, catalogue réduit.
**Spec** — secteurs 116 × 34, rayon 10, 12 px/500, `--charbon` + `--flou`, disposition inchangée (rayon 96 px) ; survol = `--accent` plein, texte `--sur-accent` ; inactif = 0,38 (inchangé). Centre : « QuickMenu » 12 px `--texte-doux` (sans profils : un libellé, pas un bouton). « Choisir l'action » : popover 240 × ≤ 360 ancré au secteur, sections 12 px/600 (Calques · Sélection · Historique · Vue · Panneaux · Outils), rangées 32 px, courante = `--accent`. Catalogue à compléter par des chemins **existants** : Plein écran, Ajuster à l'encre (existe), Texte, Guide ⏻, Référence ⏻, **Nouveau repère ici**, **Repère suivant** (*propres à Encre*), puis Retourner la vue quand §3.2 existe. Accessibilité : `role="menu"`, secteurs `role="menuitem"`, flèches = rotation dans l'hexagone, Échap ferme.
**Priorité** — style + centre + groupes : **P2 · S** ; actions ajoutées : **P2 · S** chacune.

## 5. Galerie

**Procreate** (P:gallery/gallery-create/01, 03, 04, 06 ; gallery-organize/01, 05, 06, 08, 09 ; gallery-preview/01, 05 ; gallery-import-share/03, 05-08) — **écran plein** (#212121), en-tête : « Procreate » ≈ 28 px gras à gauche, à droite en **texte** « Select · Import · Photo · ＋ ». Grille aérée de vignettes **sans cadre** (≈ 11 % de la largeur), dessous titre gras 11 px + dimensions grises. Tap = ouvrir ; tap sur le titre = renommer (clavier) ; balayer à gauche = Share · Duplicate · **Delete rouge** ; maintenir-glisser = réordonner, lâcher sur une autre = **pile** (deux vignettes décalées, « Stack · 2 artworks ») ; pincer-tourner = redresser l'aperçu ; pincer = **aperçu plein écran** (flèches, balayage) ; Select = cercles cochés sous les vignettes + filet bleu sous l'en-tête + barre « Stack · Preview · Share · Duplicate · Delete · ✕ » ; ＋ = popover « New canvas » (préréglages avec badges profil/dimensions, ligne balayable Edit/Delete, icône Custom Canvas).
**Encre** (`#galerie`, `src/galerie.ts` ; non capturée en banc) — modale 880 px centrée **sur le dessin**, fond `--charbon-plein`, en-tête « Galerie — N documents » + « ＋ Nouveau canvas » + « × » ; grille `minmax(180px, 1fr)` de **cartes encadrées** : vignette 108 px de haut (256 px source, « pas d'aperçu » sinon), nom 12 px/600 (double-clic = renommer), méta « ouvert · N traits · modifié JJ/MM/AAAA hh:mm », **3 boutons texte par carte** (Ouvrir/Ouvert, Dupliquer, Supprimer → « Confirmer » 4 s) ; tri par date de modification ; ligne « Copie de secours » ; note de pied (date, index, persistance). Nouveau = « Canvas N ». Import `.encre` : **pas dans la Galerie** (Actions ▸ Partager).
**Écart** — posture (modale vs lieu), densité (3 boutons × N cartes), pas de sélection multiple, pas de piles, pas d'aperçu, pas d'import ni de préréglages, date absolue.
**Spec**
```
┌──────────────────────────────────── 1320 × 840, plein écran ──────────────────────────────────┐
│ Galerie                                                    Sélectionner   Importer   ＋        │ 64 px
│ ⟲ Copie de secours de « Rue » — il y a 2 min      [Restaurer] [Jeter]                         │ si réserve
│ ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐                                 │
│ │ 220×165 │  │         │  │ ▞▞ pile │  │         │  │         │   5 colonnes, écart 40 / 36     │
│ └─────────┘  └─────────┘  └─────────┘  └─────────┘  └─────────┘                                 │
│ ● La pièce   Rue sous…    Études        Canvas 4     Phare                                     │ 13 px/600
│ 24 258 traits · il y a 2 h   …        3 documents                                              │ 11 px doux
│ ⚠ Ton navigateur n'a pas promis de garder tes documents — exporte en .encre   [Exporter]       │ si non persistant
└────────────────────────────────────────────────────────────────────────────────────────────────┘
```
- Fond `--charbon-plein`, `z-index` au-dessus de tout ; titre 28 px/700 à `x = 32` ; actions texte 15 px `--texte`, « ＋ » glyphe 24 px ; grille `repeat(auto-fill, minmax(208px, 1fr))`, `padding: 24px 32px`. Vignette 4:3, `object-fit: contain`, rayon 4, ombre `0 4px 14px var(--ombre-40)`, **aucun cadre** ; document ouvert = point `--accent` 8 px devant le nom ; entrée abîmée = liseré `--abime-bord` sur la vignette + ligne `--abime-texte`.
- Méta : « N traits · il y a 2 h » (réutiliser la date relative de la copie de secours) ; pas de dimensions — l'infini n'en a pas ; **l'étendue** (« ≈ 368 A4 ») va dans l'aperçu.
- Carte : clic vignette = ouvrir ; clic nom = renommer (Procreate ; double-clic accepté) ; souris : « ⋯ » 24 px en haut à droite de la vignette au survol + clic droit → menu Ouvrir · Renommer · Dupliquer · Partager ▸ (.encre, PNG) · Supprimer… (`--danger`) ; tactile : balayer à gauche → Partager · Dupliquer · **Supprimer** (rouge). Suppression = popover « Supprimer « Rue » ? C'est définitif. [Annuler] [Supprimer] » (le document ouvert reste non supprimable, avec sa raison).
- **Sélectionner** : filet 2 px `--accent` sous l'en-tête, actions remplacées par « Pile · Aperçu · Partager · Dupliquer · Supprimer · ✕ » (atténuées à 0 sélection ; Pile ≥ 2) ; cercle 18 px devant chaque nom (`role="checkbox"`), glisser sur plusieurs = sélection rapide.
- **Piles** : lâcher une carte sur une autre (la cible s'allume `--accent-voile-fort` après 400 ms) ; vignette = 2 cartes décalées ±3° ; entrer = en-tête « ‹ Galerie · Études » ; renommer comme un document. Dép. : l'index gagne `pile?: string` et `ordre: number` — **catalogue seulement**, jamais la base d'un document (leçon n°36).
- **Aperçu** : Espace sur la carte survolée ou « Aperçu » → plein écran fond `rgba(0,0,0,.92)`, image 1024 px, ‹ › 44 px aux bords, ←/→, Échap ferme, ⏎/double-clic ouvre ; légende « Rue sous la pluie · 24 258 traits · ≈ 368 A4 · 12 repères » (*propre à Encre*).
- **＋ Nouveau canvas** : popover 300 px ancré sous « ＋ » : « Papier blanc » · « Papier crème » · « Tableau noir » · « Carnet à points » · « Quadrillé » (vignette 28 × 20 + chip « infini ») ; nom par défaut « Sans titre » puis « Sans titre 2 » (U12).
- **Importer** : sélecteur `.encre` + dépôt sur la grille (voile `--accent-voile`, « Dépose pour ajouter à la galerie ») ; l'import **ajoute** un document au lieu de remplacer le courant — c'est plus sûr que l'import actuel.
- **État vide** : glyphe 64 px, « Aucun document » 17 px/600, « Crée ton premier canvas avec ＋ ou importe un fichier .encre. » 13 px doux, deux boutons.
- Accessibilité : `role="dialog" aria-modal` conservé ; grille `role="list"`, cartes focusables (Tab), ⏎ ouvre, F2 renomme, Suppr demande, Espace aperçoit, `⌘A` en mode sélection ; focus rendu au bouton Galerie à la fermeture. Pendant la Galerie, la boucle de rendu peut dormir (rien de visible dessous).
**Priorité** — plein écran + vignettes nues + menu « ⋯ » : **P1 · M** ; date relative, noms « Sans titre » : **P1 · S** ; sélection et lot : **P2 · M** ; aperçu : **P2 · M** (dép. vignette 1024 px générée à la bascule) ; import dans la Galerie : **P2 · S** ; préréglages : **P2 · S** ; piles + réordonner : **P2 · L**.
- **Fait (09/11, point 12)** : écran plein (couvre la barre du haut), en-tête « Galerie » 28 px + compte, « ＋ Nouveau canvas » et la sortie écrite « Retour au dessin » (Échap) ; grille `minmax(208px, 1fr)` (140 au téléphone) de vignettes nues 4:3 ; document ouvert = point d'accent + « Ouvert · N traits » ; tap vignette = ouvrir (⏎/Espace au clavier), tap nom = renommer ; menu « ⋯ » (au survol, toujours au tactile) Ouvrir · Renommer · Dupliquer · Supprimer (confirmation en deux temps gardée) ; date relative (« Modifié il y a 2 h », absolue au survol) ; focus entré à l'ouverture, Tab piégé, Échap ferme le menu puis la Galerie, focus rendu au bouton Galerie ; toast au-dessus des panneaux pleins (z 61). Parqués : sélection et lot, aperçu, piles (16-17), import, préréglages, balayage tactile. `banc:galerie-plein-ecran`, captures `docs/codex-analyste/preuves/galerie-plein-ecran/`.

## 6. Gestes et retours visuels

**Procreate** — notification flottante de confirmation à l'annulation (handbook § Gestures : « Two-Finger Tap = Undo, notification de confirmation ») ; plein écran = une seule petite icône en haut à gauche (P:interface-gestures/gestures/12) ; bulles de valeur à côté de la barre (gestures/15, 23) ; curseur de brosse = contour de la forme (interface/06) ; fenêtres Copier/Coller et Référence flottantes et déplaçables. *(Connaissance produit, non capturée dans le corpus : pastille « zoom % / rotation ° » en haut pendant le pincement.)*
**Encre** — `#toast` (haut 52 px, 12 px, rayon 8, **2,4 s fixes**, 178 appels, `aria-live polite`) ; `#qs-indic` (pilule haut 12 px) ; bandeaux `#sans-sauvegarde` (assertif), `#pilotage`, `#rejeu-bandeau` ; loupe de pipette ; `#xform-angle` ; `#pastille-rot` (bas droite, monospace, clic = redresser) ; `#sortie-plein-ecran` (« ⤢ Plein écran — Échap pour sortir », texte permanent). **Aucun** indicateur de zoom hors overlay `d` ; **aucune** notification d'annulation (seul le refus « Terminez le trait pour annuler ») ; curseur = réticule.
**Spec**
- **Notification d'historique** (P1 · S/M) : pilule au créneau du toast, « ↶ Annulé : trait » / « ↷ Rétabli : 3 traits » ; en rafale « ↶ Annulé ×12 » (le compteur change, la pilule reste) ; 1,2 s après le dernier pas ; aussi pour les taps 2/3 doigts. Dép. : `history.ts` n'étiquette que les lots → table « type d'op → libellé » (« trait », « gomme », « calque ajouté », « transformation »…).
- **HUD de vue** (P1 · S, *propre à l'infini*) : pendant molette, pincement, rotation : pilule haut centre « ×1,84 », « ×3,2·10⁹ » (notation à exposant dès 10⁴, comme `formatterEchelle`), « · 12° » si tourné, « ⊘ plafond » à la butée ; disparaît 700 ms après le dernier changement ; il **prend le créneau** du toast pendant le geste (le toast attend). Écriture DOM au plus une fois par rAF et seulement si le texte change — rien dans le chemin du trait ; garde bloquante.
- **Pastille de vue** (P2 · S) : `#pastille-rot` devient « ×3,2·10⁹ · 12° », visible hors ×1 ± 5 % ou angle ≠ 0 ; clic = mini-menu « Redresser ⇧R · Ajuster à l'encre F · Revenir à ×1 · Nouveau repère ici ».
- **Toast** (P1 · S) : pilule rayon 999, 32 px min, `max-width: 520px`, 13 px, 2 lignes max ; durée `clamp(2 s, 2 s + 45 ms × caractères, 6 s)` (nos toasts disent quoi ET comment défaire, ils sont longs) ; même texte = réarmement, pas de clignotement.
- **Sortie du plein écran** (P2 · S) : le libellé se replie en icône 28 × 28 après 2 s et se redéplie au survol/focus (indicateur + sortie conservés, règle UX de Reda).
- **Curseur de brosse** (P2 · M) : cercle au diamètre ÉCRAN de la brosse en survol (stylet, souris), en CSS `cursor: url(svg)` régénéré **au changement de taille ou de zoom**, jamais par `pointermove` ; au-delà de 128 px (limite navigateur), retour au réticule ; interrupteur « Curseur de brosse » dans Préférences.

## 7. Tableau de priorités

| # | Élément | Prio | Effort | Dépendances / garde |
|---|---|---|---|---|
| 1 | `title` de la clé Actions corrigé + `⌘K` | P0 | S | aucune |
| 2 | Doigt masqué (U10) | P0 | S | aucune |
| 3 | Barre du haut dans l'ordre Procreate | P1 | S | `id` inchangés |
| 4 | Coquille Actions : titre, flèche, 6 onglets icônes, rangées, sous-pages | P1 | M | `prefs.ts` `HubVue` ; bancs `hub-tab-*` |
| 5 | Ajouter / Canvas / Vidéo / Aide en rangées (déplacements) | P1 | S | 4 |
| 6 | Partager = liste de formats + sous-page | P1 | M | 4, `exporter.ts` |
| 7 | Préférences en rangées + Pression et lissage global | P1 | M | 4, `pressure.ts`, garde, banc Wacom |
| 8 | Notification d'historique | P1 | S/M | libellés d'op dans `history.ts` |
| 9 | HUD de vue (zoom/rotation) | P1 | S | garde (rAF) |
| 10 | Toast en pilule, durée proportionnelle | P1 | S | aucune |
| 11 | Barre latérale : sans « T/O », bulle nommée, carré = pipette (arbitrage) | P1 | S | `tools.ts` |
| 12 | Galerie plein écran, vignettes nues, menu « ⋯ », dates relatives | P1 | M | `galerie.ts` |
| 13 | Infos du canvas (écran plein) | P2 | M | 4 |
| 14 | Contrôles gestuels (écran plein, par fonction) | P2 | M | 7, `gestes.ts` |
| 15 | Retourner la vue H/V | P2 | M | `camera.ts`, garde |
| 16 | Galerie : sélection + lot, aperçu, import, préréglages | P2 | M | 12 |
| 17 | Galerie : piles + réordonner | P2 | L | 12, index (catalogue seul) |
| 18 | QuickMenu : pilules, libellé central, liste groupée, actions Encre | P2 | S | aucune |
| 19 | Pastille de vue, sortie plein écran repliée, curseur de brosse, bulle avec aperçu | P2 | S–M | garde pour le curseur |
| 20 | Ciseaux/Cutter dans la barre Sélection | P2 | S | arbitrage Reda |

## 8. Ce qui reste propre à Encre (ne pas « aligner »)

Repères (barre haute + Canvas + QuickMenu) · zoom sans plafond et sa notation à exposant (HUD, pastille de vue, Infos) · Verrou d'épaisseur / Mode ligne / Accrocher dans la barre latérale · rejeu **reconstruit** (pas de time-lapse enregistré, pas d'interrupteur « Enregistrement ») · référence jamais exportée · copie de secours et avertissement de persistance dans la Galerie · bandeaux « sans sauvegarde » et « pilotage » (assertif / poli) · l'onglet Actions qui s'ouvre sur Partager · pas de Crop & Resize, remplacé par le cadre d'export.
