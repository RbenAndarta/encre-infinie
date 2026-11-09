# UI Procreate ↔ Encre — Ajustements, Sélection, Transformation, Guides, Texte (30/09)

> Étude UI/UX en LECTURE SEULE (rien touché dans `src/` ni `index.html`). Sources Procreate : 55 captures
> du manuel lues réduites (`docs/procreate-handbook/photos/{adjustments,selections,transform,drawing-guides,text}/`,
> citées `adj/interface-04` = `adjustments/adjustments-interface/04-…`) + les cinq `.md` du handbook.
> Sources Encre : `.atelier/ui-encre/{00,07,08,09,12,13}-*.png`, `index.html` (CSS + DOM), `src/ajust.ts`,
> `src/guides.ts`, `src/texte.ts`, `src/main.ts`, constats A25-A27, A34 et note `docs/atelier/ux.md` (U2, U3, U11).
> Mesures Procreate : captures 1000 px = iPad 1366 pt, donc **pt = px capture × 1,366** ; la barre haute y fait
> 44 pt, comme la nôtre (44 px) — les cotes ci-dessous sont données **à 1× pour une fenêtre de 1320×840**.

## Résumé (12 lignes)

1. **Bug visible P0** : le menu Ajustements s'affiche en texte courant (« Balance des couleurs Inverser Courbes » sur une ligne, capture 07) — `#ajust .pop-action` n'a AUCUNE règle CSS (seuls `#actions`, `#guides`, `#texte`, `#sel-simplify` en ont).
2. Procreate range **toutes les commandes d'outil en BAS** (panneau flottant) et **la valeur en HAUT** (bande fine + %) ; Encre met tout — nom, portée, onglets, rail, lecture, sorties, aide — dans UNE carte en haut au centre (`#ajust-barre`, 380 px min) qui recouvre le dessin et le toast (tous deux à `top: 52px`).
3. Procreate conclut un ajustement par une **croix de 5 tuiles au tap sur le canvas** (Appliquer/Défaire/Aperçu/Annuler/Réinitialiser) ; Encre par 4 boutons dans la carte. À ajouter, en gardant les boutons pour la souris.
4. Les ajustements à plusieurs réglages (TSL, Balance, Bruit, Lueur…) montrent chez Procreate **3 curseurs côte à côte** ; Encre montre UN rail et des onglets de canal : 3 gestes au lieu d'un, et des libellés anglais (Scale, Burn, Amount, Fall off, Clouds…).
5. Barres Sélection/Transformation : même squelette Procreate — **contrôle segmenté des modes en haut, rangée d'icônes+libellés en bas**, 700-810 pt de large ; Encre = pilules texte en vrac sur 1 à 3 rangées (`flex-wrap`), sans icône, ordre différent.
6. Sémantique trompeuse côté sélection : « Feather » d'Encre n'est qu'un halo d'AFFICHAGE, « Remplissage » est une teinte d'affichage (≠ Color Fill), « Hachures animées » désigne les fourmis de la frontière (≠ hachures diagonales sur le non-sélectionné).
7. Boîte de transformation : Procreate = pointillés blancs/noirs animés, nœuds en anneaux, nœud jaune CARRÉ ; Encre = trait bleu plein 1,5 px, nœud jaune ROND. Deux verts de rotation différents dans le code (`0x34c759` boîte, `0x1fae52` guides) alors que le commentaire dit « repris à l'identique ».
8. Guides : Procreate a un **écran d'édition modal** (titre, barre de teinte, Annuler/Terminé, panneau bas à 4 modes + curseurs + « Dessin assisté ») ; Encre = popover 280 px à 6 pilules et réglages en `<input type=range/color>`, sans sortie « Annuler ».
9. Texte : Procreate crée la boîte « Texte » d'emblée + **barre compagnon** flottante au-dessus + **panneau Style en feuille basse à 4 colonnes** ; Encre = popover 280×76vh qui défile, texte explicatif, et le focus volé (A27) qui envoie les lettres aux raccourcis.
10. P0 (correctifs, compatibles avec le cap « pas de refonte avant testeurs ») : CSS du menu, focus texte (A27/U2), rayon de flou en px écran (A34), barre de sélection qui vole le geste (U11), consigne du flou de mouvement (A26), infobulles périmées.
11. P1 (refonte de parité, après feu vert de Reda) : bande de valeur + panneau bas + croix d'actions ; barres Sélection/Transformation à deux étages ; écran Guides ; compagnon + feuille Style.
12. Cinq arbitrages pour Reda en fin de document (sortie par la baguette = Appliquer ?, hachures, texte au centre, recul de l'écran Guides, fusion Lasso/Polygonal).

## Principes visuels Procreate constatés

- **Valeur en haut, commandes en bas, toile au milieu** : pendant un mode, rien n'occupe le centre (adj/color-02, sel/interface-03, tr/interface-01).
- **Une bande pleine largeur sous la barre haute** (38 pt) nomme le mode : glyphe, nom, **%** et un **caret ▾ bleu** ; une **ligne bleue de 2 pt** au bas de la bande EST la jauge (adj/blur-05 : 30 % = 30 % de la largeur).
- **Contrôle segmenté** = seule façon de choisir un mode : fond sombre, segment actif **plein bleu**, icône 14 pt + libellé 12 pt (Layer|Pencil, Freeform|Uniform|Distort|Warp, 2D Grid|Isometric…).
- **Rangée d'actions = icône au-dessus, libellé dessous**, pas égal (~100 pt), aucune bordure ; l'action ARMÉE a son icône en bleu (sel/interface-03 « Add »).
- **Panneaux flottants** : charbon translucide, rayon ~14 pt, 20 pt du bord bas, largeur = contenu, jamais pleine largeur sauf feuille de style texte.
- **Curseurs** : libellé à gauche et valeur à droite SUR la même ligne, piste fine, remplissage bleu, bouton petit ; pistes en dégradé quand la grandeur est une couleur (Teinte arc-en-ciel, Cyan→Rouge).
- **Popover ancré à son bouton** avec titre gras 22 pt et « + » à droite (Selections, Settings, Guide Options, Gradient Library).
- **Signalétique de nœuds** : bleu = échelle/position, vert = rotation (tige), jaune carré = cadre ; pointillés = en cours, plein = maillage.
- **Sorties par le geste** : retaper l'outil valide, taper la toile ouvre les actions ; « Done » en pastille pleine et « Cancel » en texte seul dans les écrans modaux.
- **Zéro prose dans l'interface** : pas un paragraphe explicatif dans les 55 captures ; l'aide passe par les libellés et les notifications.

## Grammaire commune proposée (réutilisée par les 5 pages)

Couleurs = jetons existants (`index.html` l. 44-250) : fond `--charbon` + `--flou`, bord `--bord`, texte `--texte` /
`--texte-doux`, accent `--accent` (#0a84ff) / `--accent-appui`, rayons `--rayon` 14 / `--rayon-petit` 8. Police système.

| Composant | Cotes à 1× (1320×840) | Détail |
|---|---|---|
| **C1 Bande de mode** | `top 44`, pleine largeur, h 36 | glyphe 14 + nom 13/600 + valeur 13 tabulaire + caret ▾ 10 (cible 28×28) ; jauge 2 px `--accent` au bas (signée : depuis le centre) ; `aria-live=polite` limité à 4/s |
| **C2 Segmenté** | h 30, segments ≥ 96, rayon 9 | fond `--surface-creuse`, actif `--accent-appui` + `--sur-accent`, icône 14 + 12/500 ; `role=radiogroup`, ←/→ |
| **C3 Panneau bas** | `bottom 16`, centré, padding 10/16/12, rayon 14 | rangée C2 (optionnelle) + rangée de C4 ou C5 ; largeur = contenu, max 960 |
| **C4 Action** | 76×40 | icône 18 + libellé 11/500 `--icone` ; armée = icône et libellé `--accent-texte` ; `aria-pressed` pour les bascules |
| **C5 Curseur** | colonne 200, gap 24 | ligne « Libellé ····· valeur » 12 px, piste 4 px `--piste`, remplissage `--accent`, bouton 12 px bordé 2 px `--charbon-plein` ; ←/→ ±1, ⇧ ±10 |
| **C6 Croix d'actions** | 5 tuiles 60×60, gap 4, rayon 12 | centrée sur le tap, bornée à 12 px des bords ; icône 18 + 11 px ; `role=menu`, flèches, Échap |
| **C7 Popover d'ancrage** | 260-300 de large, 8 au-dessus/au-dessous du bouton | titre 17/700, « + » 28×28 à droite ; lignes 40 |

Règles transverses : le toast descend à `top: 88px` quand C1 est ouverte (aujourd'hui toast et barre d'ajustement
partagent `top: 52px`) ; aucun paragraphe dans un panneau d'outil (l'aide va en infobulle ou en toast « ce qui vient
de se passer + comment le défaire », le point fort relevé par `ux.md`) ; tout bouton de panneau garde le focus hors de
lui (`pointerdown` → `preventDefault`) pour ne jamais voler une saisie (classe A27) ; glyphes SVG dessinés maison
(règle du dépôt : « aucune icône d'ailleurs ») — ~34 glyphes nouveaux au total, à confier à la passe d'icônes.

## 1. Ajustements

### 1.1 Menu Ajustements

- **Procreate** (adj/interface-03, adj/color-01, adj/blur-01) : popover ancré sous la baguette (pastille bleue), **328 pt** de large, titre « Adjustments » gras ; **4 groupes** séparés d'un vide de ~19 pt : couleur (4), flous (3), effets (6), déformations (Liquify, Clone) ; lignes de 42 pt, texte 13 pt, fond de ligne à peine plus clair ; **aucune explication**.
- **Encre** (capture 07, `index.html` 4909-4968) : popover 280 px, deux paragraphes explicatifs (« vectorielles… nette à tout zoom », « un flou ne se re-tessellise pas, aucun logiciel ne sait faire ça ») + une note de bas ; les 14 entrées **s'enchaînent en texte courant** faute de style ; « Inverser » placé dans les corrections (Procreate l'a en action de calque) ; infobulle du bouton périmée (« teinte, saturation, luminosité »).
- **Écart** : rendu cassé ; hiérarchie par prose au lieu de groupes ; 2 groupes au lieu de 4.
- **Spec** : popover 300 × auto, `left: 10px` (droitier) / `right: 10px` (gaucher, règle l. 426 déjà là), titre « Ajustements ». Quatre groupes-cartes (fond `--surface-basse`, rayon 10, lignes 40, texte 13, séparateur 1 px `--separateur` entre lignes, 14 px entre groupes) : **Couleur** — Teinte, saturation, luminosité · Balance des couleurs · Courbes · Carte de dégradé · Inverser ; **Flous** — Flou gaussien · Flou de mouvement · Flou de perspective ; **Effets** — Bruit · Netteté · Lueur · Glitch · Trame · Aberration chromatique ; (Liquéfier/Cloner absents : non livrés, ne rien montrer). La distinction vectoriel/rendu se dit par un **suffixe discret** à droite des lignes d'effets : « rendu » 10 px `--texte-doux` (infobulle : « rendu à l'échelle de la vue — absent de la vue dense »). Les deux paragraphes partent dans l'aide (`?`). Clavier : ↑/↓ parcourt, ⏎ ouvre ; `role=menu`. Infobulle du bouton : « Ajustements — couleur, flous, effets du calque actif ».
- **Priorité** : P0 pour la règle CSS manquante (S, 15 lignes de CSS) ; P1 pour les 4 groupes et le retrait de la prose (S). Dépendance : aucune.

### 1.2 Interface d'un ajustement (valeur, glissé, Calque/Pinceau, conclusion)

- **Procreate** : bande pleine largeur « ⚙ Halftone 3% ▾ » sous la barre haute (adj/interface-04/05) ; **glisser n'importe où sur la toile** à gauche/droite change la valeur, la ligne bleue avance (adj/blur-05, adj/noise-03) ; le caret ouvre un segmenté **Layer | Pencil** de 309×42 pt sous la bande (adj/color-02) — en Pencil on PEINT l'effet, icône « sparkle » ; les réglages secondaires vivent dans le panneau bas (adj/bloom-03 : Transition / Size / Burn) ; **tap sur la toile** → croix Appliquer (haut) / Défaire (gauche) / Aperçu (centre) / Annuler (droite) / Réinitialiser (bas) (adj/interface-05) ; retaper la baguette **applique** et sort.
- **Encre** (`#ajust-barre`, CSS 3140-3345, DOM 4974-5030) : carte centrée en haut, 380 px min, qui empile nom + portée (« Calque « X » — 12 traits » en monospace), plages, onglets de canal (un seul canal réglable à la fois), rangée Régler/Peindre ✦/Gomme/Inverser (effets de rendu), graphe, préréglages, bande, rail 4 px à zéro central, lecture, Aperçu (maintenu)/Réinitialiser/Appliquer/Annuler, ligne d'aide. Sortie sans « Appliquer » = annulation (arbitrage 3 de la vague 9). Défauts vécus : A26 (consigne « glisse horizontalement » pour un geste 2D), A34 (en zoom ×38 le même glissé donne ≈ 340 px de flou à l'écran, lu « 9 u »).
- **Écart** : tout au même endroit, au-dessus du dessin qu'on juge ; un canal à la fois ; unités « u » opaques ; pas de conclusion au tap ; libellés anglais (Scale, Octaves, Burn, Size, Amount, Fall off, Displace, Clouds/Billows/Ridges, Full Color…) ; bascules codées en canaux 0↔1 à glisser (Multi, Additive, Displace, Directional).
- **Spec** :
  ```
  ┌ barre haute 44 ─────────────────────────────────────────────────────────────┐
  ├ C1 36 : ◎ Flou gaussien  24 %  ▾ ───────────────────────────────────────────┤ ← jauge 2 px à 24 %
  │                      ┌ Calque ┊ ✦ Pinceau ┐  (C2 300×30, sous le caret, 8 px) │
  │                             (toile libre)                                   │
  │               ┌ C3 : Transition ── 40 %   Taille ── 12 px   Intensité ── 35 % ┐│
  └───────────────┴──────────────────────────────────────────── bottom 16 ─────┘┘
  ```
  **C1** porte le canal PRINCIPAL et son %, toujours en % de la plage (Procreate) ; l'infobulle et la lecture d'accessibilité donnent la grandeur physique (« 18 px à l'écran · 0,47 u »). **Glisser sur la toile** règle le principal en relatif ; **le glissé travaille en px ÉCRAN** (correctif A34 : rayon monde = px ÷ zoom, même règle Lueur/Taille et Flou de mouvement/Course). **Caret ▾** : ouvre/ferme le C2 « Calque | ✦ Pinceau » (effets de rendu seulement ; pour les couleurs le caret est absent) ; en Pinceau, une sous-rangée C2 compacte (h 26) « Peindre | Gomme | Inverser la zone » — nos trois sous-modes gardés. **C3** porte les canaux SECONDAIRES en curseurs C5 côte à côte et les modes en C2 : TSL = 3 curseurs à pistes dégradées (Teinte arc-en-ciel, Saturation gris→pur, Luminosité noir→blanc), 700 de large ; Balance = 3 curseurs appariés « Cyan ·· Rouge », « Magenta ·· Vert », « Jaune ·· Bleu » + bouton carré 36 (☀) qui ouvre un C7 « Ombres / Tons moyens / Hautes lumières » ; Bruit = C2 « Nuages | Houle | Crêtes » + Échelle / Octaves / Turbulence + bouton ⚙ → C7 « Monochrome | Multicolore » + bascule « Additif » ; Lueur = Seuil / Taille / Intensité ; Aberration = C2 « Perspective | Déplacement » + Transition / Atténuation (ou Flou / Transparence) ; Flou de perspective = C2 « Positionnel | Directionnel » ; Trame = C2 « Couleur | Sérigraphie | Journal » ; Glitch = C2 « Artefact | Vague | Signal | Divergence » + Blocs / Fréquence / Zoom ; Flou gaussien, Netteté, Inverser = pas de C3. **Flou de mouvement** : pas de curseur Direction ; toast à l'entrée « Glisse dans le sens de la traînée : la longueur règle la course » (A26). **Conclusion** : un clic/tap SANS glissé sur la toile ouvre **C6** « ✓ Appliquer / ↶ Défaire / ◉ Aperçu (maintenir) / ⊘ Annuler / ⟲ Réinitialiser » ; clavier ⏎ = Appliquer, Échap = Annuler, Espace maintenu = Aperçu, ⌘Z = Défaire le dernier réglage. Les 4 boutons actuels restent, en **pied de C3** (h 28, `sobre`, alignés à droite) pour la souris, jamais en haut. La portée (« Calque « Brume » · 12 traits ») passe en infobulle de C1 et dans le toast d'entrée. Le disque/point focal (`#ajust-disque`, 22 px) passe à **56 px** : disque `--poignee-fond`, bord 1,5 px blanc, point central 3 px (adj/chroma-03, adj/blur-06).
- **Priorité** : P0 = A34 (M, `ajust.ts`) et A26 (S) ; P1 = C1 + C3 + C6 (L, `index.html` + `ajust.ts`, qui BÂTIT déjà onglets et canaux depuis `AJUST_DEFS` : ajouter à chaque canal `rang: 'principal' | 'secondaire'` et `forme: 'curseur' | 'bascule'`) ; P1 libellés français (S). Dépendance : toast à 88 px ; arbitrage 1.

### 1.3 Éditeurs : Courbes, Carte de dégradé

- **Procreate** : Courbes = panneau bas 560×165 pt : graphe 400×130 à gauche (histogramme RVB coloré, nœuds creux, grille 4×4) + colonne de 4 boutons empilés Gamma (actif bleu) / Red / Green / Blue (adj/color-04). Carte de dégradé = « Gradient Library » 820×125 pt : titre + « + », 8 cartes 110×72 (nom + barre de dégradé), la carte active en relief (adj/color-05) ; édition = bande avec pastilles carrées de couleur, « Done », et la roue Colors s'ouvre AU-DESSUS de la pastille (adj/color-06).
- **Encre** : `#ajust-graphe` 260×190 et `#ajust-bande` 260×46 empilés DANS la carte du haut, préréglages en pilules texte (`ajust.ts` 3993), onglets Gamma/R/V/B au-dessus.
- **Spec** : Courbes → C3 de 460×170 : graphe 340×150 (outline 1 px, fond `--fond-graphe`, conservé tel quel — la règle outline/border de la l. 3245 reste) + colonne C2 VERTICALE 96 de large « Gamma / Rouge / Vert / Bleu ». Dégradé → C3 700×120 « Bibliothèque de dégradés » (titre 15/700, « + » à droite), 8 cartes 76×64 (nom 11 px en haut, barre 60×10 en bas, active = bord 2 px `--accent`), défilement horizontal au-delà ; « + » ou double-clic sur une carte → mode édition : bande 640×28 + pastilles carrées 22 (bord 2 px blanc), « Terminé » à droite ; tap sur pastille = sélecteur de couleur compact ancré au-dessus (réutiliser `#palette` compact).
- **Priorité** : P1, M. Dépendance : C3 de 1.2 ; sélecteur de couleur compact (doc 2/couleurs).

## 2. Sélection

### 2.1 Barre de sélection

- **Procreate** (sel/interface-03/06/09, sel/automatic-05, sel/shape-02) : panneau bas **811×109 pt**, 20 pt du bord. Étage 1 : segmenté 522×33 pt **Automatic | Freehand | Rectangle | Ellipse** (icône + libellé). Étage 2 : 8 actions C4 **Add · Remove · Invert · Copy & Paste · Feather · Save & Load · Color Fill · Clear**, « Add » en bleu quand armé. Freehand fait AUSSI le polygonal (tap = nœud). La barre n'existe que sous l'outil S : dès qu'on prend un autre outil, elle disparaît et le masque reste (sel/interface-07, sel/automatic-06). Seuil Automatic : maintenir + glisser, valeur en haut.
- **Encre** (capture 08, DOM 5378-5670, CSS 2546-2770) : une rangée de pilules texte 12 px : Lasso · Polygonal · Rectangle · Ellipse · « Automatic 15 % » · | · Ajouter · Retirer · Intersecter · (Tout déverrouiller) · ⚙ sur une 2ᵉ ligne ; avec sélection vivante s'ajoutent Copier → calque · Couper → calque · Supprimer · Inverser · Plus ⋯, puis le COMMUN (angle, ↻ 45°, Réinitialiser, Valider ⏎, Annuler Échap). Jusqu'à 3 rangées (`flex-wrap`). U11 : la barre couvre le bas et un lasso qui y commence clique ses boutons.
- **Écart** : pas de hiérarchie modes/actions ; mode Automatic en dernier et en anglais ; pas d'icônes ; Feather/Save&Load cachés dans ⚙ et Plus ⋯ ; pas de « Désélectionner » écrit ; barre qui vole le geste.
- **Spec** :
  ```
  ┌──────────────────────────── C3 680 × 88, bottom 16 ─────────────────────────────┐
  │   [✺ Automatique │ ✎ Main levée │ ⬠ Polygone │ ▭ Rectangle │ ◯ Ellipse]  (C2 540)  │
  │  ⊕Ajouter ⊖Retirer ⊗Intersecter ◧Inverser ⧉Copier-coller ♡Enregistrer ⌫Désélect. ⋯Plus │
  └────────────────────────────────────────────────────────────────────────────────┘
  ```
  Étage 1 (C2 h 30) : cinq modes dans l'ordre Procreate, « Polygone » gardé tant que la fusion n'est pas tranchée (arbitrage 5) ; le seuil d'Automatique ne vit plus dans le libellé : pendant le glissé de seuil, **C1** s'ouvre « ✺ Seuil de sélection 15 % » et se referme au relâché. Étage 2 (8 × C4 76×40) : Ajouter / Retirer / Intersecter (bascules armées, bleu = armé), Inverser, **Copier-coller** (= notre « Copier → calque », toast inchangé), **Enregistrer** (ouvre 2.3), **Désélectionner** (Clear ; ⇧⌘A), **Plus ⋯** (C7 380 : Couper → calque, Supprimer ⌫, ordre ⤒↑↓⤓, Grouper/Dégrouper, Recoller, Verrouiller, Tout déverrouiller (n), Simplifier…, Même couleur/brosse/calque, Signalétique…). Sans sélection vivante, les actions qui n'ont rien à traiter sont **atténuées** (règle `hors-outil`, jamais cachées : la barre ne saute pas). Le COMMUN (angle, sorties) quitte cette barre : il appartient à la boîte (§ 3). **Anti-vol du geste (U11)** : pendant tout geste commencé sur la toile, la barre passe `pointer-events: none` + opacité 0,35 ; si la boîte englobante de la sélection ou le pointeur entre dans la bande basse de 120 px, la barre se replie en pastille 44×44 (« S ▴ ») collée au bord bas, un clic la rouvre. « Feather » et « Color Fill » ne figurent PAS sur la barre : chez nous ils ne font pas ce que Procreate promet (voir 2.2).
- **Priorité** : P0 anti-vol (S) ; P1 barre à deux étages + icônes (M, CSS + 13 glyphes ; `syncSelectionBar` garde ses ids, bancs et pilote intacts) ; P2 C1 pour le seuil (S). Dépendance : passe d'icônes.
- **Fait (09/11, barre à deux étages)** : étage 1 = contrôle segmenté Automatique · Main levée · Polygone · Rectangle · Ellipse (glyphes), Ciseaux et Cutter en glyphes seuls, Tout déverrouiller ; étage 2 = Ajouter · Retirer · Intersecter · ⚙ · Inverser · Copier-coller · Couper · Supprimer · **Enregistrer ♡** (le geste de « Zone… », la liste reste dans Plus) · **Désélectionner** (⇧⌘A) · Plus ; le COMMUN sur une 3ᵉ rangée ; 18 glyphes (2 repris de la barre du haut) ; « Hachures animées » → « Pointillés animés ». Décisions du lead : Couper/Supprimer restent sur l'étage, actions cachées (pas atténuées) sans sélection, largeur inchangée (banc:petit-ecran), « classique » rendu tel quel (glyphes tus, arrivées masquées). Restent : C1 du seuil (P2), popover ♡ à vignettes (P2), COMMUN rendu à la boîte (§ 3). Captures : `docs/codex-analyste/preuves/barre-selection-2-etages/`.

### 2.2 Retour visuel, Feather, signalétique

- **Procreate** : en cours = pointillés animés + cercle gris au point de départ (sel/freehand-03) ; validé = **hachures diagonales animées sur le NON-sélectionné** (sel/interface-06/07) ; Automatic = zone en couleurs inversées (sel/automatic-06) ; opacité du masque réglée dans Actions → Préférences « Selection mask visibility 35 % » (sel/settings-01) ; Feather = adoucit le masque (agit sur la peinture).
- **Encre** : teinte des traits pris (65 %) + frontière pointillée (6/4 px, provisoire 3/7) ; `#sel-reglages` « Signalétique de la sélection » : Remplissage (= teinte), Visibilité 20-80 %, **Feather 0-24 px = halo affiché seulement** (note : « ne change pas ce qui est sélectionné »), « Hachures animées » = fourmis sur la frontière, éteintes par défaut.
- **Écart** : trois mots Procreate réemployés pour d'autres sens ; pas de lecture « ce qui n'est pas pris ».
- **Spec** : renommer dans le popover (qui devient « Signalétique… » du menu Plus) : « Teinter la sélection » (bascule), « Visibilité » (20-80 %), « **Halo d'affichage** » (0-24 px), « **Pointillés animés** » ; réserver « Contour doux » et « Remplir » au jour où ils agiront sur le dessin. P2 : option « Hachurer le reste » — motif 45°, période 6 px, trait 1 px `--texte` à 18 % (thème sombre) / 22 % noir (papier), dérive 8 px/s, masqué par le contour de sélection, seulement sous l'outil S (donc hors chemin pointeur→pixel, comme les fourmis, `main.ts` 2594).
- **Priorité** : P1 renommages (S) ; P2 hachures (M). Arbitrage 2.

### 2.3 Enregistrer / Charger (Save & Load)

- **Procreate** (sel/advanced-03) : C7 « Selections » 260 pt ancré au-dessus du bouton cœur, « + » en haut à droite, lignes 48 : vignette N/B 60×40 du masque + « Selection 1 » ; maintien long sur l'outil S = « Masque rechargé ».
- **Encre** : « Zone… » au bout du menu Plus ⋯ + liste `#sel-zones` (zones NOMMÉES : on garde le contour, pas les traits).
- **Spec** : bouton **Enregistrer** (♡) de la barre → C7 300 « Sélections enregistrées » + « + » (enregistre, nom « Sélection 1, 2… » éditable au double-clic via un bouton ✎ — pas de double-clic qui déclenche aussi « charger », cf. A33) ; ligne 48 = vignette 56×40 (contour blanc rempli sur `--charbon-plein`, calculée une fois à l'enregistrement) + nom 13 + ⋯ (Renommer, Supprimer) ; clic = recharger (toast « « Sélection 2 » rechargée — ce qui s'y trouve maintenant est pris »). P2 : maintien 500 ms sur le bouton S = recharger la dernière sélection.
- **Priorité** : P1 déplacement + popover (S) ; P2 vignettes (M) et maintien long (S).

## 3. Transformation

### 3.1 Barre de transformation

- **Procreate** (tr/interface-01/02, tr/distort-03, tr/warp-03) : panneau bas **751×109 pt** : segmenté **Freeform | Uniform | Distort | Warp** ; 7 actions **Snapping · Flip Horizontal · Flip Vertical · Rotate 45° · Fit to Canvas · Bilinear (interpolation) · Reset** ; en Warp la 1ʳᵉ action devient « Advanced Mesh ». Valider = retaper la flèche. « Snapping » ouvre un C7 « Settings » 258 pt : bascules Magnetics / Snapping, curseurs Distance (5) et Velocity (8.0) (tr/snapping-01).
- **Encre** (DOM 5479-5580 ; capture 09 = barre de sélection, faute de sélection) : pilules Uniforme · Libre · Distort | Magnétisme | Retourner H · Retourner V · Recentrer + commun : [Cadre] champ d'angle ° · ↻ 45° · Réinitialiser | Valider ⏎ · Annuler Échap. Un seul interrupteur « Magnétisme » (guides bleus/jaunes + crans de 15°), distance figée (`SNAP_BOITE_PX = 6`).
- **Écart** : ordre des modes inversé, « Distort » en anglais, pas d'icônes, pas de réglage d'accrochage, « Recentrer » (bouge la VUE) à la place de « Fit to Canvas » (bouge l'OBJET) ; les sorties écrites (règle de Reda, constat n°31) n'existent pas chez Procreate — à garder.
- **Spec** : C3 720×88. Étage 1 : C2 « ⬚ Libre | ⬚ Uniforme | ⬚ Distorsion » (Déformation/Warp absent : non livré, non montré) centré, et à droite de l'étage les deux sorties en pilules h 28 : « Annuler » (`sobre`) · « Valider » (`--accent-appui`) — retaper l'outil V valide aussi (Procreate). Étage 2 (C4) : **⚡ Accrochage** (ouvre C7 « Réglages » 260 : bascule « Magnétisme — axes et crans de 15° », bascule « Accrochage — guides bleus et jaunes », curseur « Distance 1-50 px » (6), la Velocity en P2), **◧ Miroir H**, **⬒ Miroir V**, **↻ Pivoter 45°**, **⤢ Cadrer** (= Recentrer la vue, libellé honnête), **⟲ Réinitialiser**. Interpolation : non pertinente en vectoriel, absente. Le champ d'angle quitte la barre (3.2).
- **Priorité** : P1 (M : CSS, 8 glyphes, scission de `selMagnet` en deux drapeaux + distance réglable). Dépendance : C2/C4.
- **Fait (09/11, barre Transformation à deux étages)** : étage 1 = champ d'angle à gauche · segmenté Libre · Uniforme (défaut) · Distorsion (glyphes ; Déformation absente) · Annuler · Valider (accent) ; étage 2 = Accrochage · Miroir H · Miroir V · Pivoter 45° · Ajuster · Réinitialiser · Recentrer (la vue, gardé), puis les quatre actions photo (avec une photo seulement) ; rangés par `order` dans la barre, aucun id déplacé. Le bouton Accrochage ouvre `#sel-accrochage` : Magnétisme (rotation par crans de 15°, Ajuster aux proportions) et Accrochage (guides bleus et jaunes) SÉPARÉS, Distance 1-50 px (défaut 6 = l'ancien `SNAP_BOITE_PX`) ; migration : l'ancien aimant allumé allume les deux. Téléphone : glyphes seuls à l'étage 2 (nom dans `title`). Banc : `banc:accrochage-reglages`.

### 3.2 Boîte, nœuds, lecture et saisie

- **Procreate** : cadre **pointillé blanc/noir animé** (plein en Warp), nœuds = petits anneaux ~10 pt, nœud vert rond au bout d'une tige au-dessus, nœud **jaune carré** sous le bas ; pendant la rotation une pastille « Rotation 20° » près du nœud (tr/interface-01) ; tap sur un nœud = saisie px (chaînon lié/délié), tap sur le vert = saisie d'angle ; Warp : menu de nœud « Move To Front / Middle / Back » (tr/warp-03).
- **Encre** (`main.ts` 16820-16876) : cadre bleu PLEIN 1,5 px, nœuds bleus pleins r 5,5 bord blanc, vert `0x34c759` r 6, jaune `0xffcc00` ROND r 6 ; lecture `#xform-angle` (pastille 12/600) ; angle saisi dans la barre ; guides d'accrochage bleus/jaunes pleine diagonale (conformes). Les guides de dessin utilisent un AUTRE vert (`guides.ts` 229, `0x1fae52`).
- **Spec** : cadre = tirets 4/4 px alternés blanc et `#1c1c1f` (lisible sur papier clair comme sur fond sombre), 1 px, phase animée à 12 px/s seulement au repos (réutiliser `antsPhase`) ; nœuds d'échelle = disque 10 px `--accent` + anneau 1,5 px blanc (conservé : décision 3E) ; vert = disque 12 px, tige 1,5 px de 28 px ; jaune = **carré 9×9** tourné avec la boîte ; UNE constante de vert partagée par `main.ts` et `guides.ts`. Lecture : pastille existante, texte « Rotation 20° » / « Cadre 20° » (marqueur n°28 conservé), 12 px au-dessus du nœud saisi. Saisie : clic SANS glisser sur le vert → C7 compact 180×72 « Rotation [ 20,0 ] ° » + ⏎ (le champ actuel `#sel-angle` y déménage, ids conservés) ; clic sans glisser sur un nœud d'échelle → C7 « L [ 312 ] ⛓ H [ 180 ] px ».
- **Priorité** : P2 (M). Dépendance : 3.1.

## 4. Guides de dessin

### 4.1 Accès et écran d'édition

- **Procreate** : Actions → Canvas → bascule « Drawing Guide » + ligne « Edit Drawing Guide » (guide-create-01) → **écran modal** (guide-create-03, 2d-01) : grand titre « Drawing Guides » 30 pt à gauche, **barre de teinte arc-en-ciel** pleine largeur sous l'en-tête avec une pastille = couleur du guide, « Cancel » (texte) + « Done » (pastille pleine) à droite ; l'œuvre reculée au centre sur fond sombre quadrillé ; nœud bleu (position) + vert (rotation) ; panneau bas **1 290×116 pt** : segmenté **2D Grid | Isometric | Perspective | Symmetry**, puis Opacity %, Thickness %, Grid size (pastille « 379px »), bascule « Assisted Drawing » ; en Symétrie la 3ᵉ case devient « Options » → C7 « Guide Options » : Vertical ✓ / Horizontal / Quadrant / Radial + bascules Rotational Symmetry et Assisted Drawing (symmetry-03/04) ; en Perspective, taper = point de fuite (3 max), tap sur un point → « Delete / Select » (perspective-05).
- **Encre** (capture 12, DOM 5090-5210) : bouton dédié dans la barre haute → popover 280 px « Guides de dessin » : pilules Aucun · Symétrie · Grille · Isométrique · Points · Perspective (6, sur 2 lignes), puis blocs révélés : sous-modes V/H/Quadrant/Radial, « Rotationnel » + paragraphe, « Assistance (calque actif) » + paragraphe, Couleur (`<input type=color>`), Opacité, Épaisseur (sans valeur lue), « Pas (px monde) » + paragraphe sur les décades, « ✕ Retirer le point sélectionné », « ↺ Réinitialiser le guide ». Réglages appliqués en direct, **aucune sortie Annuler**. Infobulle du bouton périmée (« symétrie »).
- **Écart** : pas de mode dédié ni de retour arrière ; 6 modes dont « Aucun » (= l'interrupteur) et « Points » (= variante de grille) ; prose ; couleur par sélecteur système.
- **Spec** :
  ```
  ┌ En-tête 56 (remplace la barre haute) : Guides de dessin        ⟲ Réinitialiser   Annuler  [Terminé] ┐
  ├ barre de teinte 4 px pleine largeur ●──────────────────────────────────────────────────────────────┤
  │                         (toile, nœuds bleu/vert visibles, points de fuite)                          │
  │ ┌ C3 960×96 : [▦ Grille 2D │ ◈ Isométrique │ ⟁ Perspective │ ◫ Symétrie] ─────────────────────────┐ │
  │ │  Opacité ─── 55 %   Épaisseur ─── 1,5 px   Maille ─── [100 u]      Dessin assisté ◯  │ Options ▴ │ │
  └─┴──────────────────────────────────────────────────────────────────────────────────────────────┴─┘
  ```
  Accès Procreate : Actions → Canevas → « Guide de dessin » (bascule, = notre « Aucun » inversé) + « Modifier le guide de dessin… » ; le bouton de la barre haute devient un raccourci vers l'écran (sa place relève du doc 1). En-tête : titre 22/700 à 20 px du bord, « Annuler » texte 14, « Terminé » pastille pleine `--accent-appui` 32 de haut ; « Réinitialiser » texte `--texte-doux` à gauche des deux. Barre de teinte : dégradé HSV plein, pastille 14 px bordée blanc = teinte du guide (saturation et valeur fixées à celles d'usine) ; clic long sur la pastille → sélecteur complet (P2). Toile : caméra INCHANGÉE (pas de recul, cf. A36 et arbitrage 4) et aucun voile — seuls les nœuds changent, épaissis (bleu 12 px, vert 12 px au bout d'un bras de 76 px). C3 : segmenté 4 modes (ordre Procreate) ; curseurs C5 avec valeurs LUES (« 55 % », « 1,5 px », « 100 u ») ; « Maille » pour Grille/Iso seulement, pastille éditable au clic ; « Dessin assisté » (bascule 44×26) ; bouton « Options » → C7 selon le mode : Symétrie = liste Verticale ✓ / Horizontale / Quadrant / Radiale + « Symétrie rotative » ; Grille 2D = « Motif : Lignes | Points » (absorbe notre mode Points). Perspective : taper la toile pose un point (3 max, le 4ᵉ tap → toast « 3 points de fuite au plus ») ; clic sur un point → C7 mini « Supprimer » au-dessus du nœud (remplace « ✕ Retirer le point sélectionné »). Sorties : « Terminé » garde, « Annuler » et Échap restaurent l'état d'ENTRÉE (instantané pris à l'ouverture), ⏎ = Terminé. Les paragraphes (décades, miroir vs rotatif, 8 premiers pixels) passent en infobulles des contrôles.
- **Priorité** : P1 (M-L : un mode plein écran de plus dans `guides.ts`, un instantané, CSS ; la logique des guides ne change pas). Dépendance : Actions → Canevas (doc 1) ; C2/C3/C5/C7.

### 4.2 Dessin assisté (Drawing Assist)

- **Procreate** (drawing-assist-03) : bascule dans l'écran des guides + « Drawing Assist ✓ » dans les options du calque ; mention **« Assisted »** en sous-titre 10 pt sous le nom du calque.
- **Encre** : case « Assistance (calque actif) » + pastille « A » sur la rangée (un clic la retire).
- **Spec** : libellé unique « Dessin assisté » partout ; rangée de calque : sous-titre « Assisté » 11 px `--texte-doux` sous le nom (au lieu de la pastille « A », dont le clic-retrait migre dans le menu du calque « Dessin assisté ✓ »).
- **Priorité** : P2 (S). Dépendance : panneau Calques (doc calques/couleurs).

## 5. Texte

### 5.1 Création, boîte et barre compagnon

- **Procreate** : Actions → Add → **Add text** (text/interface-01) → boîte « Text » au centre, mot présélectionné, couleur active, police par défaut ; boîte = contour bleu 1 px + deux **nœuds bleus** latéraux (largeur, retour à la ligne) ; **barre compagnon** flottante juste au-dessus (text/edit-01 : 567×123 pt) : étage 1 = champ police (nom dans sa propre fonte) + champ style (« Regular ») + 4 alignements ; étage 2 = Keyboard · Clear · Cut · Copy · Paste · Select all · Vertical ; « Edit style » au bout de la barre du clavier.
- **Encre** (capture 13, DOM `#texte`) : bouton T → popover 280 px avec deux paragraphes et « + Ajouter du texte (au centre de la vue) » ; il faut ensuite cliquer la toile ; en composition, le MÊME popover défile (76vh) avec toutes les sections. A27/U2 : après un curseur du panneau, les lettres tapées déclenchent les raccourcis (X, C…) et la boîte se ferme sans rien poser. A25 : largeur par défaut estimée (« BOJA » → « BOJ / A »).
- **Écart** : un écran d'explication avant d'agir ; tout le style en permanence dans une colonne étroite au lieu d'un compagnon court + d'un panneau à la demande ; saisie fragile.
- **Spec** : T (et Actions → Ajouter → « Ajouter du texte ») crée TOUT DE SUITE une boîte « Texte » au centre de la vue, mot sélectionné, curseur actif ; un clic sur la toile avec l'outil déjà ouvert crée la boîte là (comportement actuel conservé, arbitrage 3) ; toast : « Texte en contours — Terminé ou Échap le pose en traits (un ⌘Z le retire) ». Boîte : contour 1 px `--accent`, nœuds latéraux disques 10 px, sélection de texte `--accent-voile-fort`. **Compagnon** : C3 flottant **560×80**, 12 px au-dessus de la boîte (dessous si < 100 px de marge), suit la boîte ; étage 1 : champ police 200×28 (nom dans sa fonte) · champ style 110×28 · C2 4 alignements 36 ; étage 2 (C4 64×36) : **Aa Style** (ouvre 5.2) · Effacer · Couper · Copier · Coller · Tout sélectionner · **Terminé** (accent) ; « Vertical » absent (non livré). **Focus (P0, A27/U2)** : tant qu'une boîte est ouverte, les raccourcis à une lettre sont coupés ; aucun contrôle du compagnon ni du panneau ne garde le focus clavier (`pointerdown` → `preventDefault`, et `blur()` au relâché d'un curseur) ; clic dans la boîte = focus rendu à la composition. **Largeur (A25)** : largeur par défaut = largeur MESURÉE de la ligne la plus longue.
- **Priorité** : P0 focus (S-M, `texte.ts` + garde des raccourcis) ; P1 compagnon + création immédiate (M) ; P1 A25 (S). Dépendance : Actions → Ajouter (doc 1).

### 5.2 Panneau Style (Edit Style)

- **Procreate** (text/edit-03) : **feuille basse pleine largeur, ~50 % de la hauteur**, en-tête (Keyboard, Cut, Copy, Paste à gauche ; « Import », « Cancel », ✓ rond bleu à droite) + 4 cartes : **Font** 260 pt (liste, chaque nom dans sa fonte, actif en pilule bleue) · **Style** 180 pt · **Design** 563 pt (Size, Kerning, Tracking, Leading, Baseline, Opacity : libellé, curseur, pastille de valeur à droite) · **Attributes** 320 pt (4 alignements segmentés, Souligné / Contour / Vertical, « TT » majuscules en bascule).
- **Encre** : sections Police / Style / Design (7 curseurs SANS valeur lue, dont « Épaisseur du trait ») / Attributs (alignements en glyphes ⯇ ≡ ⯈ ☰, cases Souligné, Majuscules) + deux paragraphes + Réinitialiser + Terminé/Annuler, dans le popover étroit.
- **Spec** : feuille basse **1320×340** (`bottom 0`, rayon 14 en haut, `--charbon`, ombre vers le haut), ouverte par « Aa Style », refermée par ✓ ; la toile garde 456 px au-dessus et la boîte y est gardée visible (si elle tombe sous la feuille, le compagnon passe au-dessus d'elle et un toast propose « ↑ Remonter la vue » — jamais de déplacement de caméra automatique). En-tête 44 : à gauche « Importer une police… » ; à droite « Réinitialiser » (texte), « Annuler » (pilule `sobre`), ✓ rond 32 `--accent-appui` (= Terminé). Cartes (rayon 12, `--surface-basse`, gap 8, marge 12) : **Police 260** (lignes 32, nom dans sa fonte, actif `--accent-appui`) · **Style 170** · **Réglages 520** — 7 lignes de 36 : libellé 12 à gauche, curseur 300, pastille valeur 64×24 éditable (« 64 pt », « 0 ‰ », « 100 % ») : Taille, Crénage (paire), Approche, Interligne, Ligne de base, Opacité, Épaisseur du trait · **Attributs 300** — C2 4 alignements avec vrais glyphes de paragraphe, rangée de 3 bascules carrées 72×32 « U̲ Souligné », « ◌ Contour » (allumé, non désactivable, infobulle « texte plein : à venir »), « TT Majuscules ». Les paragraphes deviennent des infobulles (crénage « entre les deux lettres du curseur »).
- **Priorité** : P1 (M-L, CSS + réorganisation DOM, ids conservés). Dépendance : 5.1 (focus).
- **Fait (09/11, points 13-14, arbitrage (A) du lead)** : C.3 de Reda GARDÉE (un appui arme, le tap décide du lieu, deux appuis ne posent rien — pas de boîte d'office au centre). Armé : plus de popover préalable, le COMPAGNON en haut au centre (« Touchez le canevas pour placer le texte » · Au centre · Quitter · ⓘ). En saisie : le compagnon SUIT la boîte (12 px au-dessus, dessous quand la marge manque, gardé dans l'écran, au-dessus de la feuille ouverte) — police (liste), 4 alignements, compteur, alerte courte (glyphes absents) ; Aa Style · Effacer · Annuler · Terminé ; aucun de ses boutons ne prend le focus, la liste des polices le rend à la boîte. Feuille Style minimale = le contenu de `#texte` (ids intacts) en feuille basse 4 colonnes, FERMÉE par défaut, refermée à chaque boîte. Hors tranche : Couper/Copier/Coller/Tout sélectionner (pas de sélection de texte au modèle), la sélection du mot « Texte », A25. `banc:texte-compagnon` ; captures `docs/codex-analyste/preuves/texte-compagnon/`.

## 6. Tableau de bord

| # | Chantier | Prio | Effort | Dépendances |
|---|---|---|---|---|
| 1 | Règle CSS `#ajust .pop-action` (menu lisible) | **P0** | S | — |
| 2 | Focus/raccourcis coupés pendant la saisie de texte (A27, U2) | **P0** | S-M | — |
| 3 | Glissé d'ajustement en px écran + lecture honnête (A34) | **P0** | M | — |
| 4 | Barre de sélection qui ne vole pas le geste (U11) | **P0** | S | — |
| 5 | Consigne du flou de mouvement (A26) + infobulles périmées (btn-ajust, btn-guides, btn-actions) | **P0** | S | — |
| 6 | Composants C1-C7 + toast à 88 px quand C1 ouverte | P1 | M | passe d'icônes |
| 7 | Ajustements : C1 + C3 par effet + croix C6 + libellés français | P1 | L | 6, arbitrage 1 |
| 8 | Menu Ajustements en 4 groupes sans prose | P1 | S | 1 |
| 9 | Courbes / Carte de dégradé dans C3 | P1 | M | 7, sélecteur compact |
| 10 | Barre Sélection à deux étages + Enregistrer + renommages (Halo, Pointillés) | P1 | M | 6 |
| 11 | Barre Transformation à deux étages + popover Accrochage (Distance) | P1 | M | 6 |
| 12 | Écran « Guides de dessin » modal + Annuler/Terminé | P1 | M-L | 6, doc 1 (Actions → Canevas) |
| 13 | Texte : création immédiate + compagnon + A25 | P1 | M | 2, doc 1 (Actions → Ajouter) |
| 14 | Feuille Style texte | P1 | M-L | 13 |
| 15 | Hachures du non-sélectionné (option) | P2 | M | arbitrage 2 |
| 16 | Boîte en pointillés alternés, jaune carré, vert unique, saisie sur nœuds | P2 | M | 11 |
| 17 | Vignettes de sélections, maintien long sur S, seuil Automatique dans C1 | P2 | M | 10 |
| 18 | « Assisté » sous le nom du calque | P2 | S | doc calques |

Cap du projet : les P0 sont des correctifs (atelier, garde + banc + commit) ; les P1-P2 sont une refonte d'habillage
qui attend le feu vert de Reda (CLAUDE.md : « pas de refactor ni de nouvel outil avant les testeurs »).

## Arbitrages pour Reda

1. **Retaper la baguette** : Procreate APPLIQUE ; Encre ANNULE (« rien ne s'engage en silence », vague 9). Reco : appliquer comme Procreate, toast « Flou appliqué — ⌘Z le retire », Échap restant la sortie sans rien écrire.
2. **Hachures sur ce qui n'est pas pris** (Procreate) en plus de la teinte de ce qui est pris (Encre) ? Reco : option, teinte par défaut — nous prenons des TRAITS, pas une région.
3. **Texte** : boîte d'emblée au centre (Procreate) ou au clic (actuel, 1640279) ? Reco : les deux (T = centre, clic sous l'outil = là).
4. **Écran des guides** : recul de caméra façon Procreate ? Reco : non tant que A36 (saut de zoom perturbant) n'est pas réglé.
5. **Lasso + Polygonal fusionnés** en « Main levée » (glisser = libre, taper = sommet) comme Procreate ? Reco : oui en P2, après les testeurs.
