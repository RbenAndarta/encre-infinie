# Étude UI 2 — Calques, Couleurs, Pipette : Procreate ↔ Encre Infinie

> Lecture seule, 30/09/2026. **Procreate** : `docs/procreate-handbook/layers.md`, `colors.md` et 37 captures
> relues, citées `L/<page>/<n°>` (= `docs/procreate-handbook/photos/layers/layers-<page>/<n°>-…`) et `C/<page>/<n°>`
> (idem sous `colors/colors-<page>/`). **Encre** : `.atelier/ui-encre/00-ecran-principal.png`, `04-calques.png`,
> `05-couleur.png`, `src/layerpanel.ts`, `src/palette.ts`, `src/main.ts` (loupe), CSS d'`index.html`.
> **Mesures** : les captures Procreate (2752×2064 = iPad 1376×1032 pt) sont rapportées en PROPORTION de l'écran
> cible 1320×840 à 1× — la largeur d'écran fait foi pour les largeurs, la hauteur pour les hauteurs.

## Résumé (12 lignes)

1. Nos deux panneaux ont la bonne STRUCTURE (Procreate l'a guidée) mais pas la bonne ÉCHELLE ni la bonne DENSITÉ : c'est ce qui les fait paraître « pauvres ».
2. Calques : rangées de 46 px, vignette 44×30, nom 12 px, contre ≈ 56 px / 68×44 / 14 px chez Procreate → P0 : agrandir, et remplacer les pastilles bleues d'état (S, α, A, ≈, 🔒) par un sous-libellé sous le nom, comme « Reference » / « Assisted ».
3. Calques : le menu d'options s'ouvre au clic droit, AU CURSEUR, en libellés bavards (« Alpha Lock ✓ (désactiver) ») ; Procreate l'ouvre d'un tap sur le calque actif, ANCRÉ à gauche de la rangée, coche à droite → P0.
4. Fusion/opacité : chez nous un popover détaché ; chez Procreate un bloc DÉPLIÉ DANS la liste au-dessus de la rangée (opacité en tête, modes nom + glyphe, aperçu en direct) → P1.
5. Manquent les gestes de liste : balayer ← (Verrouiller/Dupliquer/Supprimer), balayer → (sélection secondaire), menu de lot sous le chevron du titre, pincer pour fusionner, Layer Select sur le canevas → P1/P2, transposés souris + Wacom + trackpad.
6. Couleurs : panneau de 200 px de contenu (Procreate ≈ 360), disque Ø 200 à anneau fin (≈ Ø 296 à anneau épais), onglets en 2 rangées de pilules texte (Procreate : barre de 5 onglets icône + libellé en pied) → P0, le plus gros gain perçu.
7. Historique et palette de pied : Procreate montre des GRILLES JOINTIVES (10 cases par rang, cases vides visibles, taper une case vide y range la couleur) ; nous 10 créneaux espacés + 6 ronds + bouton « + palette » → P0.
8. Onglet Palettes : Procreate empile des CARTES (grille complète, coche, « … ») sous un segment Compact/Cartes et un « + » de titre ; le nôtre mêle thèmes du papier, aide, liste compacte et grille → P1 (où vont les thèmes : à arbitrer).
9. Harmonie : le mode devient un sous-titre-menu (5 chips + ligne d'aide aujourd'hui) ; Valeur : cartes HSB / RVB / hexa ; Classique : champ carré plein cadre → P1, S chacun.
10. Pipette : notre loupe est un disque PLEIN Ø 84 CENTRÉ sur la pointe — elle cache le pixel visé ; Procreate montre un ANNEAU évidé (≈ Ø 112) à réticule → P0, S, CSS seul, hors chemin chaud.
11. Tout est DOM hors chemin pointeur→pixel ; points sensibles : aperçu de fusion au survol (coût de recomposition), vignettes plus grandes (coût de cuisson), geste horizontal dans `rowdrag.ts` partagé calques/palettes.
12. Ordre proposé : T1 échelle des calques, T2 menu d'options ancré, T3 panneau couleur 360 + onglets + grilles, T4 loupe annulaire (P0), puis T5-T11 (§ D) ; 5 arbitrages pour Reda (§ E).

## Principes visuels Procreate constatés

- **Une plaque, pas des cartes.** Panneau sombre translucide flouté (rayon ≈ 14) avec caret vers son bouton ; dedans, la liste est UNE plaque un peu plus claire aux filets fins ; seul l'objet sélectionné porte un aplat (bleu système plein). `L/layers-interface/01`.
- **Trois niveaux de texte** : titre de panneau gras ≈ 22, libellés 14 regular, méta 11 en gris (« Reference », « Assisted », « History »). Pas de capitales, pas d'emoji, glyphes monochromes au trait.
- **Colonne d'état fixe à droite** : lettre de fusion puis case de visibilité, alignées de rangée en rangée ; l'état passif (la lettre) n'a pas de fond.
- **Le contenu d'abord** : vignettes grandes (≈ 1/5 de la largeur du panneau), grilles de couleurs JOINTIVES (rayon seulement aux coins du bloc), disque sur toute la largeur.
- **Menus ancrés** : popovers flous qui sortent À GAUCHE du panneau à la hauteur de l'objet visé, texte seul aligné à gauche, coche à droite pour les bascules, destructif en rouge en dernier. `L/layers-options/01, 07`, `L/layers-organize/06`, `C/colors-palettes/07, 10`.
- **Déplier sur place plutôt qu'ouvrir ailleurs** : les modes de fusion s'insèrent DANS la liste, les actions de balayage poussent la rangée. `L/layers-blend/01`, `L/layers-organize/10`.
- **Deux bleus** : bleu vif = primaire, bleu sombre désaturé = secondaire, sans liseré. `L/layers-organize/01`.
- **Navigation en pied** : onglets icône + libellé, l'actif en bleu (icône et texte), sans fond. `C/colors-interface/01`.
- **Le titre suit l'onglet** et porte l'action de création (« Palettes » + « + »). `C/colors-palettes/02`.
- **Geste d'abord, menu ensuite** : le fréquent a un geste (tap, maintien, balayer, pincer) ; le menu reste la voie lente et découvrable.

## Conventions de la spec

Jetons existants d'`index.html` : `--panneau` (charbon 0,88 + `--flou`), `--surface`, `--surface-haute`, `--surface-survol`,
`--voile-05/12/20`, `--separateur`, `--accent` #0a84ff, `--accent-appui` #0a6fd8, `--accent-texte`, `--icone`,
`--danger` #ff453a, `--texte`, `--texte-doux` (0,60), `--ombre-45/55`, `--cerne-vif`, rayons 14/8/4. Police système.
Entrées visées : souris, Wacom, trackpad (pas d'écran tactile supposé). Tout reste DOM hors chemin pointeur→pixel ;
tout écouteur posé sur `document` garde l'early-return « zéro écriture DOM au départ d'un trait ». Règle UX de Reda
tenue partout : tout état a un indicateur et une sortie. **P0** = défaut perçu tout de suite ; **P1** = parité de
structure ; **P2** = gestes avancés. **Effort** : S ≤ ½ j, M 1-2 j, L ≥ 3 j.

## A. PANNEAU CALQUES

### A1. Conteneur et en-tête
- **Procreate** — colonne ≈ 27 % de la largeur (≈ 366 px ici), caret ; en-tête : « Layers » gras + pastille ronde à chevron (grise ; bleue en sélection multiple) + « + » fin à droite ; liste dans une plaque ; « Background color » dans sa propre plaque en bas. Chevron → menu de lot : Select All, Group, Merge, Share, Duplicate, Delete (rouge), icônes au trait. `L/layers-interface/01-02`.
- **Encre** — colonne 380 px (bonne largeur), caret, titre 22/600, « ＋ » 28 px sur fond `--surface` ; en sélection multiple, pilules « Sélection : N — annuler » et « Grouper » ; pilule « Solo — sortir » ; Fond épinglé en pied. `04-calques.png`, `layerpanel.ts:160-229`.
- **Écart** — pas de menu de lot ; « ＋ » sur fond plein alourdit ; les pilules d'état concurrencent le titre ; pas de plaque de liste.
- **Spec** — en-tête 48 px : `Calques` 22/600 · 6 · **chevron** rond Ø 18 (`--surface`, glyphe ⌄ 10 ; `--accent` plein + chiffre 11/700 blanc dès 2 calques sélectionnés) · à droite « + » glyphe 20 SANS fond (survol `--surface-survol`, rayon 8, zone 32). Clic chevron → popover ancré dessous : `Tout sélectionner` / `Tout désélectionner` · filet · `Grouper` · `Fusionner` · filet · `Exporter…` (s'il existe un export par calque, sinon absent) · `Dupliquer` · filet · `Supprimer` (`--danger`) ; icônes 16 au trait à gauche. Les pilules « Sélection » et « Grouper » disparaissent (sortie = `Tout désélectionner`) ; « Solo — sortir » RESTE (état sans équivalent visible chez Procreate). Liste dans une plaque `--voile-05`, rayon 10, marge 8 ; Fond dans sa plaque, 8 px dessous, libellé `Couleur de fond`.
- **P0** (plaques, « + », chevron visuel) · **P1** (menu de lot) · S + M · hooks `onGroupCreate`, `onDeleteMany` existants ; duplication et fusion de LOT à créer.

### A2. Rangée de calque
- **Procreate** — ≈ 57 px ; vignette ≈ 68×50 au ratio du canevas, damier sous le transparent ; nom 14 ; sous-libellé 11 gris (« Reference », « Assisted ») ; lettre sans fond ; case carrée arrondie ; actif = aplat bleu pleine largeur, texte blanc, case blanche à coche bleue. `L/layers-interface/01`, `L/layers-options/07`, `L/layers-create/01`.
- **Encre** — 46 px (7 + 30 + 7 + bords), vignette 44×30 (bitmap 88×60), nom 12, lettre 13, case 22 ; états actifs en PASTILLES 22 px pleines d'accent : `S`, `α`, `A`, `≈`/`≈2`, `🔒` (emoji) ; groupe déplié = emoji 🗂 ; calque masqué = nom et vignette à 38 %. `index.html:2210-2440`.
- **Écart** — vignette ≈ 3× plus petite en surface ; nom trop petit ; jusqu'à cinq pastilles bleues qui crient plus fort que la sélection ; emoji hors du langage au trait.
- **Spec** — rangée 56, padding 0 10 : `[vignette 68×44, rayon 4, liseré 1 --voile-12, damier] 12 [texte flex:1 : nom 14/500 ellipsis ; sous-libellé 11/400 --texte-doux, absent s'il est vide] [cadenas SVG 14 si verrouillé] [lettre 13/400, colonne fixe 28] 8 [case 22 dans une zone 32]`. Sous-libellé = états actifs joints par « · », dans l'ordre `Solo · Verrouillé · Alpha Lock · Assisté · Écrêté · Effet` (`2 effets`…) ; CHAQUE mot est un bouton texte (souligné au survol, infobulle « Cliquer pour désactiver ») : la sortie directe voulue par la règle UX survit, sans pastille. Rangée active : sous-libellé à 75 % de blanc. Vignette : bitmap 136×88 (2×). Masqué : garder les 38 % (plus explicite que Procreate). SVG au trait 1,5 pour cadenas et dossier.
- **P0** · M · `drawThumb` (taille du bitmap) et cadence de cuisson des vignettes dans `main.ts` à mesurer (×2,3 pixels).

### A3. Sélection primaire / secondaire
- **Procreate** — tap = primaire (bleu vif) ; balayer → = secondaire (bleu sombre, sans liseré), en nombre illimité ; le chevron du titre passe au bleu. `L/layers-organize/01`.
- **Encre** — ⌘clic = secondaire ; `--accent-voile-fort` + liseré `--accent` (se lit comme un focus).
- **Spec** — secondaire : aplat `rgba(10,132,255,0.32)`, sans liseré, texte blanc. Geste : glisser horizontal vers la droite ≥ 32 px (souris, stylet ; trackpad : `wheel` horizontal) = bascule secondaire, retour élastique 150 ms. ⌘clic reste ; ⇧↑/⇧↓ étend au clavier.
- **P1** · M · `rowdrag.ts` : verrou de direction sur les 8 premiers px (vertical = réordonner, horizontal = balayer), à éprouver AUSSI sur les palettes qui partagent le module.

### A4. Menu Options du calque
- **Procreate** — tap sur le calque DÉJÀ actif ; popover flou ≈ 140 pt, collé à gauche du panneau à hauteur de la rangée ; texte seul 13, aligné à gauche, lignes ≈ 28 ; coche à droite des bascules. Ordre : Rename, Select, Copy, Fill Layer, Clear, Alpha Lock, Mask, Clipping Mask, Drawing Assist, Invert, Reference, Merge Down, Combine Down. `L/layers-options/01, 07, 12`, `L/layers-interface/03`.
- **Encre** — clic droit, menu posé AU CURSEUR, 12 entrées : Renommer, Dupliquer, Fusionner vers le bas, Combiner vers le bas (groupe), Alpha Lock, Verrouiller, Masque d'écrêtage, Remplir le calque, Solo — afficher seul (re-cliquer : sortir), Sélectionner le contenu, Vider le calque, Supprimer ; bascules écrites « … ✓ (désactiver) ». `layerpanel.ts:327-381`.
- **Écart** — ouverture non découvrable, position sans lien avec la rangée, libellés bavards, ordre différent, Dessin assisté absent du menu.
- **Spec** — ouverture : clic sur la rangée active (hors case, lettre, sous-libellé ; distingué d'un début de glisser par le seuil de `rowdrag`) OU clic droit (alias). Popover 208, `--panneau` + flou, rayon 12, padding 6, à 8 px du bord gauche du panneau, aligné sur la rangée (borné à la fenêtre), caret vers elle. Lignes 32, 13/400 à gauche, coche SVG 14 `--accent` à droite. Contenu Encre, ordre Procreate : `Renommer` · `Sélectionner` · `Remplir le calque` · `Vider` · filet · `Alpha Lock` · `Masque d'écrêtage` · `Dessin assisté` · filet · `Fusionner vers le bas` · `Combiner vers le bas` · filet · `Solo` · `Verrouiller` · `Dupliquer` · `Supprimer` (rouge). Les entrées Procreate sans moteur (Copier, Masque, Inverser, Référence) n'apparaissent PAS (pas de bouton muet, leçon 64). Entrée impossible (Fusionner sur la rangée du bas) : grisée + infobulle qui dit pourquoi. Échap, re-clic, clic ailleurs, repli du panneau : ferme (`closeFloats` + `MutationObserver` existants).
- **P0** · M.

### A5. Modes de fusion et opacité
- **Procreate** — taper la lettre DÉPLIE un bloc dans la liste, juste au-dessus de la rangée : ligne « Opacity ──● Max », puis liste défilante des modes (nom à gauche, glyphe à droite, courant en aplat bleu, aucun titre de famille) ; `Normal` est rangé ENTRE les familles Assombrir et Éclaircir ; défiler prévisualise en direct. Raccourci : tap à deux doigts sur une rangée → barre d'opacité bleue en haut du canevas, glisser n'importe où. `L/layers-blend/01`.
- **Encre** — popover 200 px séparé, collé à gauche du panneau : « Opacité N % » + curseur 5-100 % pas 5, puis familles titrées (Assombrir…) et boutons « M — Multiplier » ; pas d'aperçu : un clic = un pas d'historique.
- **Écart** — le lien rangée ↔ réglage se perd ; ni aperçu ni raccourci d'opacité ; plancher 5 %.
- **Spec** —
```
│ Personnage                     N  ☑ │
│ Opacité  ──────────────────●    Max │  40 px ; piste 4, bouton Ø 16 ; « 72 % » sinon
│ Couleur plus sombre              ◐  │  modes 32 px, 13/400, glyphe SVG 16 à droite
│ Normal                           N  │  ← courant : aplat --accent-appui, texte blanc
│ Éclaircir                        ☼  │  bloc = 40 + 9 × 32 visibles, défilement propre,
│ …                                   │  ouvert centré sur le mode courant
│ Bords                          N  ☑ │  la rangée réglée, juste SOUS le bloc
```
  Opacité 0-100 %, pas 1. Survol d'un mode = aperçu (hook `onBlendLive` à créer, jumeau d'`onOpacityLive`) ; quitter le bloc sans clic = mode d'origine ; clic = UN pas d'historique. Re-clic sur la lettre, Échap, clic sur une autre rangée = replie. Tant que les 25 glyphes n'existent pas, la lettre-badge actuelle tient lieu de glyphe. Raccourci « deux doigts » : `O` maintenu + glisser horizontal sur le canevas → barre 28 sous la barre haute « Opacité du calque 72 % » (O semble libre, à confirmer).
- **P1** (bloc) · M · **P2** (raccourci O) · S · aperçu : coût de recomposition par survol à mesurer au banc sur l'Air 8 Go (cf. backlog V2 « coût composite ») avant de l'activer.

### A6. Groupes
- **Procreate** — entête compacte ≈ 40 px, chevron ⌄ à DROITE du nom, pas de lettre ; membres en retrait ≈ 16 ; menu : Rename, Ungroup, Flatten, Merge Down, Combine Down. `L/layers-organize/06`.
- **Encre** — entête pleine hauteur, fond `--voile-05` et bord POINTILLÉ, flèche ▸/▾ à gauche, emoji 🗂 si déplié, « Nom · N » ; menu clic droit : Renommer, Dissoudre le groupe, Supprimer le groupe (N calques).
- **Spec** — entête 40, sans fond ni pointillé : `[vignette 68×28 : composite si replié, filet horizontal si déplié] 12 [nom 14/600 · compte 11 --texte-doux] [chevron 16 ⌄/› dans la colonne de la lettre] [case]`. Membres : retrait 16. Menu (clic sur l'entête active, clic droit) : `Renommer` · `Dégrouper` · `Aplatir` · `Fusionner vers le bas` · `Combiner vers le bas` · filet · `Supprimer le groupe` (rouge). `Aplatir` absent tant que la fusion de groupe n'existe pas.
- **P1** · S (visuel) + M (Aplatir) · fusion multi-calques partagée avec A1.

### A7. Gestes de la liste
- **Réordonner** — Procreate : maintien puis glisser, la rangée se réduit en MINI-RANGÉE sous le doigt, un espace s'ouvre ; un lot porte une pastille verte « +3 ». `L/layers-organize/07-08`. Encre : fantôme pleine taille ×1,03 + espace pointillé accent. Spec : fantôme à 60 % (228 × 34, ombre `--ombre-55`), pastille `+N` Ø 18 `--accent` pour un lot, espace plein `--accent-voile` sans pointillé. **P2** · S.
- **Balayer ←** — Procreate : la rangée glisse et découvre `Lock` · `Duplicate` · `Delete` (rouge). `L/layers-organize/10`, `L/layers-mask/01`. Encre : absent. Spec : glisser horizontal ← ≥ 32 px → contenu décalé de 240, trois cases 80 × 56, 12/600 : `Verrouiller`/`Déverrouiller` et `Dupliquer` (`--surface-haute`), `Supprimer` (`--danger`) ; clic ailleurs ou balayer → referme. **P1** · M (même verrou de direction qu'A3).
- **Pincer pour fusionner** — Procreate : pincer deux rangées fusionne toute la plage, les rangées se tassent pendant le geste. `L/layers-options/10`. Encre : absent. Spec : pincement de trackpad au-dessus de la liste (`wheel` + `ctrlKey`) avec primaire + secondaire choisis → tassement animé, relâcher = `Fusionner` du menu de lot. **P2** · M · fusion de plage.
- **Layer Select** — Procreate : toucher le canevas → popover CLAIR des calques présents sous le point (vignette + nom). `L/layers-organize/02, 04`. Encre : seul « Sélectionner le contenu » depuis le panneau. Spec : popover 220 au point, rangées 40 (vignette 44×28 + nom 13), clic = calque actif ; UNE lecture d'index spatial par clic, jamais au survol. Déclencheur à choisir : ⌥ est pris (pipette), ⌘+clic aussi (trait de dessous) → piste : clic droit sur le canevas (aujourd'hui seulement `preventDefault`, vérifier le QuickMenu). **P2** · M.

### A8. Écrêtage, fond, états vides, accessibilité
- **Écrêté** — Procreate : retrait + petit crochet ↳ à gauche. `L/layers-options/06`, `C/colors-interface/13`. Encre : retrait 16 + « ↓ » texte → garder, dessiner le crochet en SVG 10. **P2** · S.
- **Fond** — Procreate : pastille couleur arrondie (rayon 10) à la place de la vignette ; taper = panneau couleur. Encre : identique (+ damier si masqué) → RAS hors libellé et plaque (A1).
- **États vides** — un calque seul : chevron présent, `Supprimer` grisé avec sa raison. Plafond 64 : « + » grisé, infobulle `Plafond de 64 calques atteint — fusionnez-en pour en libérer`. Calque vide : damier seul.
- **Accessibilité** — liste `role="listbox"`, rangée `role="option"` + `aria-selected`, `aria-describedby` → sous-libellé ; ↑/↓ = calque actif, ⌥↑/⌥↓ = déplacer, Espace = visibilité, Entrée = menu d'options, F2 = renommer ; case `aria-label="Visible — <nom>"`, lettre `aria-label="Mode Normal, opacité 100 %"` ; anneau de focus 2 `--accent` décalé 2. **P1** · S.

## B. PANNEAU COULEURS

### B1. Conteneur et en-tête
- **Procreate** — ≈ 27 % de la largeur (≈ 360 px), caret sous la pastille ; POIGNÉE grise ≈ 36×5 centrée en haut (tirer = détacher) ; « Colors » gras à gauche ; primaire + secondaire = deux rectangles ≈ 40×20 arrondis à droite. `C/colors-interface/01`, `C/colors-disc/01`.
- **Encre** — boîte 222 px, contenu 200 (`VUE_W`), pas de titre ; en-tête = paire P/S soudée 32×24 + carré « précédente » 22×24 + champ hexa + bouton ⇱. `05-couleur.png`, `palette.ts:976-1017`.
- **Écart** — panneau étroit (≈ 60 %) : c'est lui qui rend disque, historique et palette petits ; en-tête chargé (quatre objets) et sans nom.
- **Spec** — largeur 360, padding 12 (contenu 336), hauteur au contenu (≤ fenêtre − 64). Poignée 36×5 `--surface-haute`, rayon 3, à 6 du haut, zone de saisie 60×16 ; glisser > 12 px = détacher (⇱ retiré). Ligne titre 40 : `Couleurs` 22/600 · à droite P 40×20 puis S 40×20, écart 6, rayon 5, liseré 1 `--voile-20` ; clic sur S = permuter (touche X inchangée). Le carré « précédente » part (la comparaison vit dans le réticule scindé du disque, déjà codé) ; l'hexa part dans Valeur (B6).
- **P0** · M · `VUE_W`/`R_EXT` (`palette.ts:564-575`) : toutes les surfaces de picking et leurs bitmaps `contexteSurface` suivent, couches recuites à la nouvelle taille.

### B2. Barre d'onglets
- **Procreate** — pied du panneau, 5 onglets égaux : icône 20 (cercle, carré plein, fourche, curseurs, grille) au-dessus du libellé 11 ; actif = icône et libellé bleus, sans fond. `C/colors-interface/01`.
- **Encre** — 5 pilules texte de 22 px sur DEUX rangées (Disque Classique Harmonie / Valeur Palettes), actif en aplat bleu.
- **Spec** — barre 48 sous un filet `--separateur`, 5 × 67 px : icône SVG 20 au trait 1,5 + libellé 11/500 ; inactif `--icone`, actif `--accent-texte`. `Disque` `Classique` `Harmonie` `Valeur` `Palettes`. `role="tablist"`, ←/→ pour changer.
- **P0** · S.

### B3. Disque
- **Procreate** — disque plein cadre : anneau de teinte ÉPAIS (≈ 14 % du Ø) à gros réticule rond rempli de la teinte, cerclé de blanc ; disque intérieur saturation (→) × luminosité (↑) à petit réticule ; pincer = disque intérieur plein cadre ; double-tap = valeurs pures. `C/colors-disc/01, 03`.
- **Encre** — Ø 200, anneau 18, réticules fins ; carré S×L écrêté au cercle ; double-clic de snapping déjà là.
- **Spec** — Ø 296 centré : anneau 40, jeu 8, disque intérieur Ø 200 ; réticule d'anneau Ø 36 rempli de la teinte pure, bord 3 blanc + ombre `0 1 3 --ombre-45` ; réticule intérieur Ø 18 scindé (courante / dernière de l'historique), bord 2 blanc. Zoom → `⌥ + molette` sur le disque intérieur (plein cadre, anneau masqué, remis à 1 à la fermeture). Clavier : flèches = S/L ±1 %, ⇧ ±10 %, PageUp/PageDown = teinte ±1°.
- **P0** (taille) · **P2** (zoom) · S + S.

### B4. Classique
- **Procreate** — champ carré S×L plein cadre, rayon 8 ; trois pistes FINES (teinte, saturation, luminosité) à bouton rond, sans libellés. `C/colors-classic/01`.
- **Encre** — champ 200 × 150 + trois curseurs de 22 px étiquetés.
- **Spec** — champ 336 × 260, rayon 8, réticule Ø 20 ; pistes 336 × 4, rayon 2, pas 28, bouton Ø 16 bord blanc 2 ; libellés visibles retirés, gardés en infobulle et `aria-label` (« Teinte 214° »).
- **P1** · S.

### B5. Harmonie
- **Procreate** — sous le titre, le NOM du mode en gris, tapable → menu des 5 modes à gauche du panneau ; roue teinte (angle) × saturation (rayon) plein cadre ; réticule primaire gros, secondaires petits ; piste de luminosité fine dessous. `C/colors-harmony/01, 02, 04`.
- **Encre** — roue Ø 200, curseur L, 5 chips « Compl. Divisé Analog. Triade Tétra. », ligne d'aide.
- **Spec** — sous-titre 13/400 `--texte-doux` + chevron 10 : `Complémentaire ⌄` ; menu ancré (facture A4) : `Complémentaire` · `Complémentaire divisé` · `Analogue` · `Triade` · `Tétrade`, coche sur l'actif. Roue Ø 296, primaire Ø 34, secondaires Ø 18 ; clic sur un secondaire = il devient la couleur active (« taper un réticule pour peindre »). Piste de luminosité 336 × 4. Chips et ligne d'aide retirées.
- **P1** · S.

### B6. Valeur
- **Procreate** — deux cartes : H/S/B puis R/G/B ; rangée = lettre · piste fine colorée · valeur à droite (« 42° », « 85% », « 255 ») ; carte « Hexadecimal » à champ pilule. `C/colors-value/01`.
- **Encre** — titres « TSL — sRGB » et « RVB 0-255 », curseurs de 22 + champs numériques, hexa en bas.
- **Spec** — cartes `--voile-05`, rayon 10, padding 8 12, écart 8 ; rangées 40 : lettre 12/600 (colonne 16 : `T` `S` `L` / `R` `V` `B`) · piste 4 au dégradé du canal + bouton Ø 16 · valeur 13 en chiffres tabulaires, colonne 48 à droite, cliquable = champ (Entrée valide, Échap annule). Carte `Hexadécimal` : libellé 13 + champ pilule 96 × 28 mono 13 à droite.
- **P1** · S.

### B7. Historique et palette de pied (Disque, Classique, Harmonie, Valeur)
- **Procreate** — « History » gris + « Clear » en pilule ; 10 cases JOINTIVES en une barre arrondie ; puis le nom de la palette active et sa GRILLE jointive (10 par rang, cases vides visibles) ; « … » bascule Historique/Palette sur petit écran. `C/colors-interface/01-02`, `C/colors-disc/03`.
- **Encre** — « History » + « Vider » ; 10 créneaux de 18 espacés de 2 ; « ✓ Défaut · fixe » ; 6 RONDS de 26 espacés ; bouton « + palette ».
- **Spec** — `Historique` 11/600 `--texte-doux` · `Vider` pilule 22 à droite ; barre 336 × 28 de 10 cases jointives, rayon 6 aux seuls bouts, case vide `--voile-05`. Puis `Défaut ✓` (11/600) · `…` à droite (→ onglet Palettes) ; grille 10 colonnes jointives, cases 33,6 × 28, ≥ 3 rangs, cases vides visibles. Clic = couleur active ; clic sur case VIDE = y ranger la couleur courante (remplace « + palette ») ; clic droit = `Définir la couleur courante` / `Effacer la pastille` (rouge). Case égale à la couleur courante : contour intérieur 2 `--accent`. Touches 1-6 = six premières cases (inchangé). Palette vide : `Cliquez une case vide pour y ranger la couleur courante.` (11 `--texte-doux`).
- **P0** · S.

### B8. Onglet Palettes
- **Procreate** — titre « Palettes » + « + » ; segment Compact / Cards ; CARTES empilées : en-tête (rond coché bleu si active, nom, « … ») + grille complète ; « … » = Set as active, Duplicate, Share, Delete ; « + » = Create new palette, New from camera / file / photos, Restore example palettes ; appui long sur une case = Clear swatch / Set current color ; vue Cards = tuiles 3 par rang avec nom approximatif. `C/colors-palettes/02, 04, 06, 07, 10`.
- **Encre** — pas de titre ; vignettes des 6 thèmes du papier + ligne ; aide ; boutons Compact/Cards ; rangées (coche, nom, « · N », 8 ronds, ⧉, ✕ à double clic armé 4 s) ; « + Nouvelle palette » ; puis grille de la palette active. `palette.ts:2470-2720`.
- **Spec** —
```
│ Palettes                          + │  titre 22/600, « + » 20 sans fond
│ [ ▭ Compact       ][ ▭ Cartes      ] │  segment 336 × 30, actif --accent-appui
│ ◉ Défaut · fixe                   … │  carte : en-tête 32, nom 13/500
│ [][][][][][][][][][]                │  grille jointive 10 col ; Cartes : 3 col,
│ [][][][][][][][][][]                │  tuiles 108 × 64, nom 11 en bas à gauche
│ ○ Ma palette                      … │  écart entre cartes 10
```
  « … » : `Définir comme active` · `Dupliquer` · `Exporter` · `Supprimer` (rouge, confirmé par un popover `Supprimer « X » (N couleurs) ?` qui remplace le ✕ armé). « + » : `Créer une palette` · `Depuis un fichier…` · `Depuis une photo…` · `Restaurer les palettes d'exemple` (fichier/photo = extraction de couleurs, P2, absents d'ici là). Palette fixe : « … » sans Supprimer. Réordonner = glisser l'en-tête de carte. Les **thèmes du papier** quittent l'onglet (hors parité) → Actions › Toile, ou section repliable en bas : à arbitrer.
- **P1** · M · `rowdrag.ts` (cartes bien plus hautes que des rangées).

### B9. Color Companion (fenêtre flottante)
- **Procreate** — version RÉDUITE : titre + ✕, disque plus petit, onglets en icônes seules, sans historique ni palette (son onglet Palettes montre l'historique en tête). `C/colors-interface/03`.
- **Encre** — le MÊME panneau complet déménagé dans une fenêtre à barre « Couleurs ✕ ».
- **Spec** — fenêtre 232 : barre 28 (titre 13/600, ✕ 20) ; surfaces Ø 196 ; onglets icônes 40 ; historique + palette masqués hors onglet Palettes. Ouverture par la poignée (B1).
- **P2** · M · géométrie paramétrée (un `VUE_W` → deux tailles).

### B10. Pastille de la barre haute
- **Procreate** — rond plein de la couleur courante ; taper = panneau ; appui long = permuter courante / précédente.
- **Encre** — rond ≈ 28, clic = panneau. **Spec** — appui long 500 ms = permuter avec la précédente + toast `Couleur précédente reprise`. **P2** · S.

## C. PIPETTE

- **Procreate** — appui long sur le canevas (délai réglable, Préférences › Gestes › Pipette) ou bouton carré Modify + tap ; LOUPE ANNULAIRE (≈ Ø 112 ici) : moitié haute = couleur visée, moitié basse = courante, centre ÉVIDÉ à réticule — le pixel visé reste visible ; un second doigt bascule calque actif / image entière, bandeau « Picking color from active layer » sous la barre. `C/colors-interface/12, 13, 14`.
- **Encre** — ⌥ + clic, ou bouton `⊙ pipette` au pied du popover de brosse (armement d'un coup, curseur dédié) ; loupe = DISQUE PLEIN Ø 84, dégradé haut/bas, CENTRÉ sur la pointe ; hexa mono 10 dessous ; ⇧ = calque actif, sans l'annoncer. `main.ts:4754-5010`, `index.html:2034-2075`.
- **Écart** — la cible est cachée (défaut d'usage, pas cosmétique) ; portée invisible ; bouton enfoui dans le popover de brosse.
- **Spec** —
```
        ╭──────────╮       anneau Ø 112, épaisseur 18
      ╱  couleur visée ╲    moitié haute
     │        ┼         │   centre ÉVIDÉ Ø 76 + réticule 1 px blanc ombré, bras 6
      ╲ couleur courante╱   moitié basse
        ╰──────────╯
          #2662D9           étiquette hexa conservée
```
  Même dégradé + `mask: radial-gradient(circle, transparent 37px, #000 38px)` ; liseré extérieur 2 `--cerne-vif`, intérieur 1 `--ombre-45`. Toujours UN `transform` et UN `background` par frame (la borne de la T10 ne bouge pas). ⇧ tenu → bandeau 28 centré sous la barre haute : `Prélèvement : calque actif` (aucun bandeau en portée par défaut). Bouton : le carré Modify de la barre latérale devient la pipette comme chez Procreate — il ouvre aujourd'hui le Brush Studio : à arbitrer. Appui long sur le canevas = option `Pipette au maintien` des préférences, éteinte par défaut (risque de conflit avec les taps et QuickShape au Wacom, cf. A28).
- **P0** (anneau + bandeau) · S · **P2** (maintien, bouton Modify) · M.

## D. Découpage proposé (une tranche = un commit, garde bloquante + banc)

| # | Tranche | Prio | Effort | Dépendances / risques |
|---|---|---|---|---|
| T1 | Calques à l'échelle : rangée 56, vignette 68×44, sous-libellés cliquables, SVG au lieu d'emoji, plaques (A1 visuel, A2, A6 visuel) | P0 | M | cadence des vignettes ; banc visuel des états S/α/A/≈/🔒 |
| T2 | Menu d'options ancré, ouvert au clic sur le calque actif (A4) | P0 | M | seuil clic/glisser de `rowdrag` |
| T3 | Couleurs 360 : en-tête + poignée, onglets en pied, disque Ø 296, historique + grille jointive (B1-B3, B7) | P0 | M | `VUE_W`, recuit des couches, touches 1-6 |
| T4 | Pipette annulaire + bandeau de portée (C) | P0 | S | aucune (CSS + un bandeau) |
| T5 | Bloc de fusion inline, opacité 0-100 (A5) | P1 | M | aperçu : coût de recomposition à mesurer |
| T6 | Chevron + menu de lot, fusion de lot, Aplatir (A1, A6) | P1 | M | fusion multi-calques côté moteur |
| T7 | Balayages ← → à verrou de direction (A3, A7) | P1 | M | `rowdrag.ts` partagé avec les palettes |
| T8 | Classique, Harmonie, Valeur refondus (B4-B6) | P1 | 3 × S | — |
| T9 | Onglet Palettes en cartes, menus « + » / « … » (B8) | P1 | M | arbitrage des thèmes du papier |
| T10 | Clavier + ARIA des deux panneaux (A8, B2, B3) | P1 | S | — |
| T11 | Mini-rangée, pincer-fusionner, Layer Select, touche O, Companion réduit, appuis longs (A7, B9, B10, C) | P2 | L | `ctrl+wheel` trackpad, index spatial, table des touches |

## E. À arbitrer par Reda

1. Clic sur le calque DÉJÀ actif = menu d'options (Procreate) : ce clic, aujourd'hui sans effet, en prend un.
2. Les pastilles d'état (S, α, A, ≈, 🔒) deviennent un sous-libellé cliquable : même sortie, beaucoup moins de bleu.
3. Les thèmes du papier : Actions › Toile, ou section repliable de l'onglet Palettes.
4. Le carré Modify de la barre latérale : pipette (Procreate) ou Brush Studio (aujourd'hui).
5. L'aperçu en direct des modes de fusion au survol, si le banc montre une recomposition sensible sur l'Air 8 Go.

## Calques T1 livré (14/10) — choix de goût tranchés « comme Procreate », à confirmer par Reda

- **Chevron du titre = sortie de la sélection multiple** : gris et désactivé sans sélection multiple (infobulle « ⌘clic sur une autre rangée ») ; bleu et chiffré dès 2 calques, un clic désélectionne tout. Il remplace la pilule « Sélection : N — annuler » ; « Tout désélectionner » du menu de lot prendra le relais en T6.
- **« Grouper » gardé** jusqu'à T6 (seule voie pour grouper une sélection quelconque).
- **États en mots sous le nom**, chacun cliquable pour sortir : Solo · Verrouillé · Verrou alpha · Assisté · Écrêté · Effet / « N effets ». « Verrou alpha » (le mot du menu) plutôt qu'« Alpha Lock » ; « Écrêté » est NOUVEAU (avant : la flèche ↓ seule, sans sortie) et dit l'état du document, Solo compris.
- **Cadenas au trait** à côté de la lettre du mode, en plus du mot « Verrouillé ».
- **Sous-libellé qui ne tient pas** : il passe à la ligne (la rangée grandit), jamais de « · » en tête de ligne.
- **Entête de groupe** 40 px sans fond, nom en gras + « · N » en gris, chevron au trait À DROITE (28 × 28 au lieu de 18 × 15), › une fois replié.
- **Un calque ⌘cliqué survolé garde son bleu** (défaut préexistant de spécificité) ; contrepartie : pas de retour de survol sur lui.
- **« Couleur de fond »** au lieu de « Fond de canvas ».

Constats laissés hors tranche : vignettes (calques et groupe replié) étirées en largeur par `drawImage` (préexistant) ; sous 480 px de large, `#btn-calques` sort de la fenêtre ; infobulle d'un bouton désactivé invisible sous Safari (batterie iPad) ; mots d'état sans Entrée/Espace (patron `pointerdown` de tout le panneau). Coût des vignettes 136 × 88 (×2,4 px) : aucun écart CPU mesurable en headless (médiane 66 → 63 ms, 0 extraction pendant un tracé) ; le GPU réel de l'Air n'est PAS mesuré.

## Calques T2 livré (14/10) — menu d'options ancré, choix de goût à confirmer par Reda

- **Clic sur le calque DÉJÀ actif = son menu** (§ E 1, tranché « comme Procreate ») ; le clic droit reste un alias, posé au même endroit. Un clic sur une autre rangée l'active sans ouvrir ; un glisser réordonne sans ouvrir ; un ⌘clic ne l'ouvre pas.
- **Sur le NOM seulement**, le menu s'ouvre 250 ms après le clic, pour laisser passer le double-clic de renommage (sans quoi il clignotait 66-166 ms) ; ailleurs sur la rangée, il s'ouvre tout de suite. Résidu : un double-clic plus lent que 250 ms montre encore le menu (écart − 250) ms.
- **Pose** : collé au bord gauche du panneau, centré sur la rangée, jamais au-dessus du panneau, borné en bas ; pointe vers la rangée (avec un fin liseré d'ombre, sinon invisible en thème clair).
- **Ordre Procreate, libellés courts** : Renommer · Sélectionner · Remplir le calque · Vider — Verrou alpha · Masque d'écrêtage · Dessin assisté (nouveau ici) — Fusionner vers le bas · Combiner vers le bas — Solo · Verrouiller · Dupliquer · Supprimer (rouge). Coches bleues à droite au lieu de « ✓ (désactiver) ». « Remplir le calque » garde son libellé sous verrou alpha (l'infobulle dit qu'il recolore l'encre posée). « Supprimer la sélection (N) » remplace Supprimer en sélection multiple.
- **Entrée impossible** : grisée + infobulle qui dit pourquoi (y compris « Supprimer le groupe » : « Un document garde toujours au moins un calque »).
- **Une seule chose par clic** : le clic qui sort de la sélection multiple, ou qui referme Fusion, ne fait que ça ; un clic n'importe où dans le panneau ferme le menu.
- **Échap** avec un menu (options, groupe, ou Fusion seule) ne ferme QUE ce menu : le panneau, la sélection et un réglage d'Ajustement en cours restent (défaut de porte de la famille A85, mesuré sur la base). Un second Échap fait ce que faisait l'ancien.

Hors tranche : un toast en haut à gauche peut chevaucher un peu le haut du menu ; infobulles invisibles sous Safari (batterie iPad) ; coût du flou non mesurable en headless (menu modal, jamais composé pendant un tracé).

## Couleurs T3 livré (15/10) — panneau « 360 » (B1-B3 + B7), choix de goût à confirmer par Reda

- **Poignée** (petite barre grise en haut) : un glisser de plus de 12 px détache le panneau, qui naît sous la main et suit le même geste ; un simple clic ne détache pas ; Entrée et Espace détachent. ⇱, le carré « précédente » et l'hexa d'en-tête sont retirés (l'hexa vit dans l'onglet Valeur).
- **En-tête** : « Couleurs » + ⓘ + rectangles principale/secondaire sur une ligne ; clic sur le secondaire = permutation (X la rend).
- **Onglets en pied** : cinq onglets égaux, pictogramme + libellé ; avec le texte à 160 %, la barre passe sur deux lignes plutôt que de coller les libellés.
- **Disque Ø 296** : anneau lisse (dégradé conique), gros réticule plein sur l'anneau, petit réticule scindé dans le disque (couleur en cours en haut, dernière utilisée en bas). Un posé hors du disque (coins, marge) ne fait rien.
- **Clavier du disque** : SEULEMENT quand on y arrive au Tab (←/→ saturation, ↑/↓ luminosité, Page↑/↓ teinte, ⇧ = ×10). Après un clic souris, les flèches restent à la toile (déplacer une sélection), même compagnon détaché ouvert — Claude a tranché contre la règle V9 des curseurs, qui ne vaut pas pour un panneau qui reste ouvert pendant qu'on dessine.
- **Historique et grille du pied jointifs** ; une case vide cliquée range la couleur APRÈS la dernière (le format des palettes n'a pas de trous) ; sur « Défaut », une « Ma palette » se crée et devient active. Historique et pied masqués sur l'onglet Palettes.
- **Clic droit sur une case pleine** : retire toujours la couleur ; le menu « Définir / Effacer » de B7 n'est pas fait.
- **Puces actives** (Harmonie, Compact/Cards) : plus de grossissement de 15 % (« Compact » sortait du panneau).
- **Hors tranche, déjà à la nouvelle largeur** : roue d'Harmonie Ø 296, carré Classique 336 de large (un peu plus coûteux au glisser : ~0,25 → ~0,35 ms par pas).

Non testé : iPad/Wacom sur la poignée, dpr 1,5, repli Safari < 16.1 de l'anneau, retour d'une autre fenêtre avec le disque focalisé (headless ne produit ni blur ni focus). Défaut voisin trouvé par la tranche C1 : le glisser des PALETTES dépose un cran à côté de l'espace affiché (même cause que C1), tranche à part.

## Pipette T4 livrée (15/10) — anneau à centre évidé + bandeau de portée, choix de goût à confirmer par Reda

- **Anneau Ø 112**, épaisseur 18, centre ÉVIDÉ Ø 76 : le pixel visé reste visible. Moitié haute = couleur visée, moitié basse = couleur courante ; étiquette hexa conservée dessous.
- **Réticule** : quatre bras de 6 px blancs ombrés qui laissent LIBRES le pixel visé et 3 px autour (la croix montre le point sans le couvrir ; la spec ne précisait pas).
- **⇧ tenu** : bandeau « Prélèvement : calque actif » centré sous la barre du haut ; il suit ⇧ même sans bouger la souris. L'étiquette hexa garde aussi sa mention « · calque actif ».
- **Le bandeau occupe la place des toasts** : un toast (« Rien à prélever ici ») passe par-dessus le temps de s'afficher.
- **Thème clair** : les bras blancs sur papier clair ne se lisent que par leur ombre.
- Au passage : la loupe de la base était décentrée de 2 px ; elle est centrée au pixel.

Non testé : curseur système qui pourrait masquer le pixel visé dans un vrai navigateur (headless ne le montre pas), iPad/Safari, Wacom ; coût de la couche promue de l'étiquette sur le GPU réel (headless seulement).

## Couleurs T8 livré (15/10) — Classique, Harmonie, Valeur refondus (B4-B6), choix de goût à confirmer par Reda

- **Classique** : champ 336 × 260 aux coins arrondis, réticule plein, puis trois fils fins (teinte, saturation, luminosité) à bouton rond rempli de sa couleur. Pistes SANS libellé visible : « Teinte 214° » en infobulle et pour les lecteurs d'écran.
- **Piste de teinte en arc-en-ciel PUR** (Classique et Valeur) ; les pistes S, L et RVB montrent le résultat.
- **Harmonie** : le mode devient un sous-titre « Complémentaire ⌄ » SANS libellé, comme Procreate — Claude a tranché contre la règle T3b (« Libellé ····· valeur ⌄ ») ; l'exemption est stricte (classe dédiée, sous le titre, valeur visible, seul de son en-tête). Le menu s'ouvre SOUS le sous-titre. Chevron à 11 px au lieu de 10 (règle T3c « rien sous 11 »). Puces et ligne d'aide retirées. Un clic hors de la roue ne fait rien.
- **Valeur** : trois cartes T/S/L, R/V/B, Hexadécimal ; valeurs en entiers (« 42° », « 85 % », « 255 » — la teinte avait une décimale) ; on clique la valeur pour la saisir : Entrée applique, Échap renonce, hors domaine refusé et restauré.
- **Clavier** au champ, à la roue et aux pistes, seulement atteints au Tab (même règle que le disque en T3).

Coût : un pas de glisser du champ Classique 175 → 3 dégradés (0,50 → 0,16 ms), luminosité d'Harmonie 185 → 1 (0,68 → 0,16 ms). Non testé : repli Safari < 16 des coins arrondis, iPad/Wacom, GPU réel de l'Air.

## Couleurs T9 livré (15/10) — onglet Palettes en cartes, menus « + » et « … » (B8), choix de goût à confirmer par Reda

- **Le titre suit l'onglet** : sur Palettes, « Palettes » et un « + » bleu remplacent « Couleurs » et la paire principale/secondaire (comme Procreate). La touche X permute toujours.
- **Une carte par palette** : en-tête de 32 (rond coché bleu sur l'active, rond vide sur les autres pour garder les noms alignés — Procreate n'en met pas), nom, « · fixe » sur « Défaut », « … » à droite ; puis la grille complète. Le compte « · N » et l'aperçu de huit ronds sont partis (la grille les montre).
- **Compact** = la grille jointive du pied (10 × 28, trois rangs au moins, cases vides visibles) : une case vide range la couleur courante dans CETTE palette, sans la rendre active ; sur « Défaut », une palette neuve. **Cartes** = tuiles de 3 JOINTIVES de 112 × 64 (la spec disait 108, avec des écarts ; Procreate les colle), nom 11 en bas à gauche, sombre sur une couleur claire ; on renomme une couleur au double-clic sur son NOM. Libellé « Cartes » au lieu de « Cards ».
- **« … »** : Définir comme active (grisée sur l'active) · Dupliquer · Supprimer (rouge, absent sur « Défaut »). Supprimer pose la question « Supprimer « X » (N couleurs) ? » dans le menu même, avec Supprimer / Annuler, focus sur Annuler ; plus de ✕ armé ni de minuterie de 4 s. Ce « Supprimer » de la question est grisé 300 ms après son affichage et ignore le second clic d'un double-clic : sans cela, un double-clic sur « Supprimer » supprimait la palette dès qu'un nom long mettait la question sur deux lignes (relevé par la garde).
- **« + »** : une seule entrée, « Créer une palette ». ABSENTS faute de moteur (un bouton qui ne fait rien est un refus muet) : Exporter (pas d'import en face — le format est à choisir avec l'import, celui de Procreate `.swatches` serait le plus utile), Depuis un fichier… / Depuis une photo… (P2), Restaurer les palettes d'exemple (il n'y a pas de palettes d'exemple).
- **Sorties du menu** : Échap ne ferme que lui (le panneau reste) ; un posé ailleurs DANS le panneau ne fait que fermer ; défiler, changer d'onglet ou refermer le panneau le ferme ; ↑/↓ au clavier.
- **Réordonner** : on saisit l'en-tête de la carte (le glisser des calques, inchangé) ; la grille, elle, choisit des couleurs.
- **Thèmes du papier** : laissés EN TÊTE de l'onglet (§ E 3 reste à trancher : Actions › Toile, ou section repliable), seulement mis à l'échelle des cartes (32 de haut, rayon 8).

Non testé : iPad/Wacom (saisie de l'en-tête au stylet), GPU réel de l'Air (le flou du menu). Limite connue, d'avant la tranche : le glisser ne fait pas défiler la liste — avec des cartes de 116 px, réordonner loin demande de défiler à la molette pendant le geste. Les cartes ne se reconstruisent que si les palettes ont changé : la fin d'un trait, compagnon ouvert sur Palettes, n'en refait aucune (la base refaisait la liste à chaque fin de trait qui changeait l'Historique).

## Fusion T5 livrée (15/10) — bloc de fusion déplié dans la liste, opacité 0-100, aperçu au survol, choix de goût à confirmer par Reda

- **Le réglage se déplie DANS la liste**, juste au-dessus de la rangée réglée (plus de popover détaché), ouvert centré sur le mode courant ; il prend 334 px et pousse les rangées sur un petit panneau.
- **Opacité 0 à 100 % au pas de 1**, « Max » à 100 % ; un glissé = une seule entrée ⌘Z. Elle descend maintenant à **0 %** (avant : 5 %) ; un calque à 0 % porte le mot **« Opacité 0 % »** sous son nom, dont le clic ouvre le réglage (règle « jamais d'état sans indicateur »).
- **Modes dans l'ordre de Procreate, SANS titres de famille** (Normal entre Assombrir et Éclaircir) : on perd les repères « Assombrir / Éclaircir… ». La lettre du mode tient lieu de glyphe tant que les 25 glyphes n'existent pas.
- **Aperçu au survol** (souris et stylet, pas au doigt : au doigt, le tap engage) : la toile montre le mode survolé, quitter la liste rend l'original, un clic engage en un pas. L'aperçu ne part qu'au premier vrai mouvement (le bloc ouvert sous une souris immobile ne change rien). Échap sous un aperçu rend le mode d'origine, puis replie.
- **Préchauffage** du premier mode avancé à l'entrée du pointeur dans la liste (une fois par session, ~30-130 ms en headless) : le premier survol d'Incrustation ne fige plus la toile. Le coût est déplacé, pas supprimé ; non mesuré sur l'Air. Un document d'un seul calque en Normal 100 % n'est pas préchauffé.
- Le bloc reste attaché au calque dont on a tapé la lettre, même si ⌘Z change le calque actif.

Non testé : iPad (pas de survol), Wacom, GPU réel de l'Air ; vue dense (champ lointain) où les modes sont approximés en Normal, comme avant.

## Calques T6 livré (15/10) — menu de lot, fusion de lot, Aplatir, choix de goût à confirmer par Reda

- **Le chevron du titre ouvre le menu de lot**, toujours (gris sans sélection multiple, bleu et chiffré avec) : Tout sélectionner / Tout désélectionner · Grouper · Fusionner · Dupliquer · Supprimer (rouge), icônes au trait. Il ne désélectionne plus d'un clic : la sortie de la sélection multiple est « Tout désélectionner », et la pilule « Grouper » est partie dans le menu. « Exporter » est absent (pas d'export par calque).
- **Une seule entrée qui bascule** « Tout sélectionner » ↔ « Tout désélectionner », comme Procreate : avec une sélection partielle, on passe par « Tout désélectionner » avant de tout sélectionner.
- **Le menu se pose sous le chevron et couvre le début des rangées**, comme celui de Procreate ; un clic ailleurs, Échap, le chevron ou le repli du panneau le ferment.
- **« Fusionner » verse les calques choisis dans le PLUS BAS** d'entre eux (il garde son nom, son groupe, son mode), en un pas d'annulation. Mêmes refus que « Fusionner vers le bas » (aspect non neutre de deux calques encrés, effets ou masques différents, écrêtage, verrou), jugés avant tout geste : un refus ne fusionne RIEN, pas même la moitié du lot, et garde la sélection.
- **Non contigus** (comme Procreate) : les calques sautés restent où ils sont, et ce qu'on y verse passe SOUS eux — le dessin change là où ils se recouvrent.
- **Groupes différents** : le résultat reste dans le groupe du plus bas ; un groupe vidé disparaît.
- **Un calque verrouillé dans le lot refuse le lot entier**, en le nommant. De même pendant une session de dessin de l'IA (un lot d'annulation de l'API ouvert) : Fusionner et Dupliquer refusent en le disant, au lieu d'entrer dans son ⌘Z.
- **Un calque écrêté dont la base n'est pas celle du fusionné refuse le lot** (ex. T, M, et S écrêté sur M : verser S dans T le ferait déborder sur T là où M n'a pas d'encre) ; le toast propose de retirer l'écrêtage de S ou de grouper plutôt que fusionner — pas de « fusionner d'abord S dans M » : la fusion suivante de M ferait le même débordement en silence (A62, mesuré). La parité Procreate serait une fusion « intelligente » qui verse S dans M d'abord, dans le même pas, ce qui suppose A62 résolu — à faire plus tard.
- **Plus permissif que la chaîne** : un calque Normal posé sur un calque écrêté se verse quand même (la chaîne de « Fusionner vers le bas » refuse son premier pas), et le rendu reste exact.
- **« Dupliquer »** copie chaque calque choisi juste au-dessus de lui (réglages, effets, masque compris), en un pas ; la sélection reste celle d'avant (Procreate sélectionne les copies). **« Supprimer (N) »** dit combien.
- **« Aplatir »** (menu du groupe, après « Dissoudre le groupe ») : le groupe devient UN calque, le plus bas de ses membres, qui garde **son propre nom** (Procreate lui donne celui du groupe ; le renommage n'a pas d'annulation ici). Un **groupe masqué refuse** (⌘Z le rallumerait). L'ordre complet de la spec (« Dégrouper », « Fusionner/Combiner vers le bas » d'un groupe) n'est pas dans cette tranche.

Coût mesuré en headless (rendu logiciel) : lot de 30 calques d'un trait 26-34 ms ; 30 calques sur un calque de 100 000 traits 43 ms ; si le calque de 100 000 est EN HAUT, ses traits sont recopiés une fois : 709 ms, contre 515 ms pour un seul « Fusionner vers le bas » de ce calque (la chaîne naïve les recopierait 29 fois). Non mesuré sur l'Air. Hors tranche, préexistants : A62 (un trait posé sous Verrou alpha migre à la fusion) ; deux calques écrêtés l'un sur l'autre refusent « Fusionner vers le bas » ; « Dissoudre » un groupe masqué rallume aussitôt ses calques, et ⌘Z le recrée visible.

## Clavier T10 livré (03/11) — clavier et lecteur d'écran des panneaux Calques et Couleurs (A8, B2, B3), choix de goût tranchés par Claude

- **La liste des calques est UN arrêt au Tab** (une `listbox` « Calques », multi-sélection) dont l'option courante est le calque actif (`aria-activedescendant`). Le focus reste sur la liste quand les rangées se refont ; un focus posé sur chaque rangée serait mort à chaque activation.
- **Touches** : ↑/↓ = calque actif (Début/Fin : le haut, le bas), ⌥↑/⌥↓ = le déplacer d'une place (le LOT entier en sélection multiple, comme le glisser ; un pas d'annulation), Espace = visibilité, Entrée = menu d'options, F2 = renommer. ←/→ ne font rien dans la liste (ni nudge, ni pellicule). ↑/↓ font ce que fait un clic : la sélection multiple est quittée. Les membres d'un groupe replié sont sautés ; l'entête de groupe n'est pas une option.
- **Seulement au clavier**, comme le disque des Couleurs (T3) : un clic dans la liste, ou n'importe quel posé (un trait sur la toile compris), rend les flèches à l'application. La liste ne compte pas comme une saisie : lettres d'outil, ⌘Z et Échap restent à l'application même quand elle a le focus.
- **Les menus ouverts au clavier prennent le focus** (menu d'options par Entrée, menu de lot par le chevron atteint au Tab) : ↑/↓/Début/Fin y circulent parmi les entrées possibles, Échap ou une entrée validée rendent le focus d'où il venait ; un clic ailleurs ne le rend pas. « Renommer » (menu ou F2) fini par Entrée ou Échap rend la liste.
- **Commandes au Tab** : seules celles du calque ACTIF (mots d'état, lettre de fusion, case) — une liste de 30 calques ne fait plus 90 arrêts.
- **Espace coche une case atteinte au Tab** (œil du calque actif, case du fond) : il allait jusqu'au pan de la toile et la case ne se cochait jamais (défaut d'avant T10). Une case CLIQUÉE laisse Espace au pan, et tout posé (un trait, un clic) lâche le focus d'une case atteinte au clavier, comme pour les boutons. Le focus d'une commande clavier survit au rafraîchissement de la liste.
- **Anneau de focus** : 2 px BLANC (`--sur-accent`) rentré de 4 px sur la rangée active — la spec disait `--accent` décalé de 2, mais la rangée active est déjà un aplat d'accent (l'anneau s'y perdait) et la liste écrête ce qui déborde.
- **Lecteur d'écran** : chaque calque dit son nom, puis son sous-libellé d'états, « Masqué » (que seule la case dit à l'œil) et le nom de son groupe ; case « Visible — <nom> », lettre « Mode Normal, opacité 100 % » ; la Couleur de fond est un bouton, sa case « Fond visible ».
- **Couleurs** : le panneau d'onglet porte le nom de l'onglet actif ; le Disque et le champ Classique sont des curseurs (`slider`, le plus proche rôle ARIA : il n'existe pas de curseur à deux axes) dont la valeur dite est la couleur entière (« Teinte 214°, saturation 50 %, luminosité 80 % ») et la valeur numérique la luminosité. Le clavier des onglets (B2) et du disque (B3) existait depuis T3 et ne change pas.

Non testé : VoiceOver réel (le banc lit les attributs, pas la voix), Safari, iPad avec clavier.
