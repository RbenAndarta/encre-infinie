# 1 — Brosses, Brush Studio, gomme : refonte UI/UX à la Procreate

Étude du 2026-09-30, lecture seule (aucune ligne de `src/` ni d'`index.html` modifiée). **Présentation et interaction
seulement** : la parité des RÉGLAGES et les murs du moteur (ruban à opacité unique, pas de tampons) sont dans
`docs/comparatif-procreate-2026-09/2-brosses.md`, qu'on ne répète pas ici.
Sources Procreate : 54 captures regardées dans `docs/procreate-handbook/photos/brushes/` (brush-library 16, brush-studio 5,
brush-studio-settings 24, paint-smudge-erase 3, dual-brush 4, brushes-share 2) + `docs/procreate-handbook/brushes.md`.
Sources Encre : `.atelier/ui-encre/00…03-*.png` (1320×840 à 2×), `src/tools.ts`, `src/brushstudio.ts`, `index.html`.
Échelle : une capture Procreate de 1000×750 = un iPad 13" de 1376×1032 pt → 1 px de capture ≈ 1,38 pt. Nos cotes sont en
px CSS à 1× pour 1320×840 ; on garde les largeurs Procreate (pt ≈ px CSS) et on tasse le rythme vertical (840 < 1032).

## Résumé

1. La « bibliothèque » d'Encre est un popover de 280 px qui empile trois métiers que Procreate sépare : CHOISIR une brosse, la RÉGLER (taille, opacité, lissage, mémoire, réinitialiser) et deux boutons hors sujet (« ⊙ pipette », « ✑ pression »).
2. Le choix se fait dans une grille 4×4 de seize tuiles ≈ 66×42 px **sans aucun nom** : seize S blancs presque identiques ; le nom n'apparaît qu'après coup, en bas du panneau. On choisit à l'aveugle.
3. Procreate : panneau de ≈ 440 pt à deux colonnes — familles (« sets », icône + nom) à gauche, brosses à droite en cartes pleine largeur (nom au-dessus d'un trait rendu) ; sélection = carte bleue pleine ; en-tête « Nom de la bibliothèque ⌄ ＋ ».
4. Aucune organisation chez nous : ni familles, ni Récentes/Épinglées, ni recherche, ni créer/dupliquer/renommer/supprimer, ni menu contextuel, ni glisser-déposer, ni import/export.
5. Gomme : même popover + trois rangées techniques (Pixel/Trait, Portée, Échelle) ; la grille reste là mais **taper une tuile fait quitter la gomme**, et c'est le bouton Brosse qui s'allume ; le Doigt est un bouton mort « à venir ».
6. Studio : modale 880×520 posée sur le dessin, sections en texte 12 px sans icône ni aperçu, fermeture par « × » sans Annuler, bloc d'essai de 344 px. Procreate : plein écran, gros titre, aperçu de la brosse, 14 sections à icônes, Drawing Pad sur la moitié de l'écran, Cancel/Done.
7. Le cœur du « ridicule » : **28 paragraphes de prose d'ingénieur (≈ 8 000 caractères)** entre les curseurs du Studio (« rouvrirait les coutures… leçons 40-42 », « 53 à 100 Mo sur 100 000 traits, mesuré », « TEST DE PROFONDEUR »). Procreate n'a AUCUNE phrase : un intitulé, une valeur, un curseur.
8. Anatomie Procreate d'un réglage : libellé à gauche + capsule de valeur à droite (« 14% », « None », « Max ») sur une ligne, curseur fin pleine largeur dessous ; taper la capsule ouvre un popover de saisie (pavé numérique, pression, inclinaison).
9. Réglages rapides : Procreate les porte sur la barre latérale — repères de mémoire gravés sur la piste, aperçu de la pointe pendant le glisser. Encre affiche des lettres « T »/« O », une pastille « 34 px » et range la mémoire dans quatre boutons « + » du popover.
10. Refonte : **P0** bibliothèque nommée à deux colonnes, réglages rapides rendus à la barre latérale, gomme sans piège, Studio plein écran sans prose avec Annuler/Terminé ; **P1** familles éditables, Récentes, recherche, menus, glisser-déposer, À propos, saisie numérique ; **P2** import/export, `.brush`, vue des bibliothèques.
11. Dépendances : `BrushKind` est une union FERMÉE de 16 clés (`types.ts:17-33`) — créer/dupliquer/importer exigent un registre ouvert persisté ; les cartes veulent des vignettes plus grandes (244×40) tirées de `peindreGeometrie` (le grain y reste invisible) ; 9 bancs visent les sélecteurs actuels.
12. On garde : le bloc d'essai vivant, la vignette RENDUE par la brosse avec sa courbe, les réglages par brosse, « taper la brosse active = ouvrir le Studio », la courbe de pression, le caret `--caret-x`, les jetons du thème sombre.

## Principes visuels Procreate constatés

- **Surfaces** — les panneaux flottent sous leur icône (caret), gris anthracite translucide sur flou fort, sans filet de bord ; le Studio, lui, est opaque et plein écran, en trois gris voisins (≈ #1b1b1b nav, #232323 réglages, #1f1f1f pad). Les colonnes se séparent par un changement de ton, jamais par un trait.
- **Rayons** — panneau ≈ 14 pt ; cartes, tuiles de familles, sections ≈ 8-11 pt ; valeurs en capsule entière ; menus ≈ 12 pt.
- **Espacements** — pas de 4/8 ; marges internes 8-12 ; pas des rangées de familles ≈ 62 pt, des cartes de brosse ≈ 88 pt, des sections du Studio ≈ 52 pt, des réglages ≈ 66 pt. Beaucoup d'air, jamais de texte serré.
- **Typographie** — SF Pro : titre de panneau ≈ 23 pt gras ; « Brush Studio » ≈ 28 pt gras ; en-têtes de groupe ≈ 16 pt semi-gras, casse normale (pas de capitales) ; libellés ≈ 15 pt réguliers ; noms de brosse ≈ 13 pt semi-gras ; valeurs ≈ 13 pt dans leur capsule. Aucune police à chasse fixe.
- **Couleur** — UN accent bleu système pour tout ce qui est choisi (carte, famille, section, option, interrupteur, piste remplie) ; jaune-orangé réservé au seul « Done » ; rouge au seul « Delete » ; vert au « + » de copie en glisser-déposer.
- **Sélection** — remplissage bleu plein, texte ET trait passent en blanc ; pas de liseré ; l'élément secondaire (double brosse) en bleu sombre.
- **Icônes** — pictogramme monochrome 16-20 pt devant chaque famille et chaque section ; dans les menus, icône à DROITE du libellé.
- **Le contenu montre, le texte nomme** — une brosse = son trait rendu (grain compris) + son nom ; jamais de glyphe de substitution.
- **Zéro prose** — aucun paragraphe dans aucun panneau ; l'aide vit dans le manuel. Les extrêmes s'écrivent en mots (None, Max, Sharp).
- **Retours** — effet immédiat sur le Drawing Pad ; capsule qui passe au bleu pendant sa saisie ; élément « soulevé » avec badge en glisser-déposer ; actions carrées révélées par balayage ; zoom animé bibliothèque ↔ vue des bibliothèques.
- **Gestes** — tap = choisir ; tap sur l'élément déjà choisi = l'éditer ; balayer à gauche = actions ; appui long = soulever ou menu ; pincer = remonter d'un niveau ; tirer vers le bas = rechercher.

---

## A. Bibliothèque de brosses

**1. Procreate** (`brush-library/01, 10, 12, 14, 20` ; états `04, 11, 13, 15, 16, 17, 02, 06, 08, 09`)
- Ouverture : taper l'icône Pinceau déjà active. Panneau ancré sous l'icône, ≈ 437 pt de large, du haut (≈ 59 pt) presque jusqu'en bas ; il reste ouvert après un choix.
- En-tête ≈ 56 pt : « Procreate Library » ≈ 23 pt gras + ⌄ cerclé (menu Rename · Share · Back to libraries, `04`) ; « + » à droite (Create new brush · Create new set · Import from Files, `14`).
- Colonne familles ≈ 144 pt : tuiles ≈ 50 pt de haut, fond un ton plus clair que le panneau, icône + nom semi-gras ; « Recent » (sablier) en tête ; active = bleu plein ; défilement propre.
- Colonne brosses ≈ 250 pt : cartes ≈ 78 pt sans fond au repos, nom en haut à gauche, trait blanc texturé ≈ 205 pt dessous ; active = carte bleue pleine ; défilement propre.
- Balayer à gauche une carte (`12`, `13`) : la carte glisse, trois boutons carrés ≈ 56 pt apparaissent (Find · Pin · Clear dans Recent ; Share · Duplicate · Delete ailleurs).
- Appui long sur une famille (`15`) : menu Rename · Duplicate · Customize icon › · Share · Delete (rouge), groupes séparés par un blanc épais.
- Glisser-déposer (`16`, `17`) : appui long → la carte se soulève (bleue, ombrée) ; survoler une autre famille l'ouvre ; badge vert « + » = copie.
- Recherche (`10`, `11`) : tirer vers le bas révèle un champ ≈ 44 pt ; l'en-tête devient « Brush Search · Cancel » ; résultats en grille de 2 colonnes (nom + trait), groupés par bibliothèque, puis rubrique « Sets ».
- Pincer (`02`, `06`, `08`, `09`) : la bibliothèque rétrécit dans « Brush Libraries », grille de miniatures, active cerclée de bleu. Combinaison (`dual-brush/01`, `13`) : en-tête « Combine · Delete », primaire bleu vif, secondaire bleu sombre.

**2. Encre** (`01-bibliotheque-brosses.png`, `tools.ts:1723-2053`, `index.html:930-935, 1233-1299`)
Popover 280 px (`right: 176px`) : grille 4×4 de tuiles ≈ 66×42 px (gap 6) avec un S blanc rendu par brosse, tuile active bleue,
nom seulement en `title`/`aria-label` ; curseurs Taille / Opacité / Lissage (libellés 11 px) ; « Mémoire » + 4 boutons « + » ;
« Brosse | Réinitialiser » grisé ; pied « Stylo · ⊙ pipette · ✑ pression ». Seize brosses dans l'ordre de la table `BRUSHES`.

**3. Écart**
- Seize S blancs quasi identiques (huit gros pâtés, quatre filaments) : l'œil ne distingue ni Fusain ni Crayon gras ; le Surligneur, pavé gris, ressemble à une tuile désactivée.
- Aucun nom sur les tuiles ; un artiste ne peut pas « aller chercher la Plume ».
- Trois métiers dans un panneau : il ressemble à un tableau de débogage (libellés minuscules à glyphes Unicode, bouton grisé en permanence).
- Taille et opacité réglables à TROIS endroits (barre latérale, popover, Studio › Propriétés).
- 280 px ne laissent pas la place d'un trait lisible ; aucune hiérarchie, aucune mémoire d'usage, aucune action sur une brosse.

**4. Spec de refonte**
```
                                   ▲ caret sous l'icône d'outil (--caret-x)
┌─────────────────────────────────────────────────────── 440 ──┐
│ Bibliothèque Encre  (⌄)                          [loupe] [+]  │ 48
│ ┌──────────────── 148 ┐  ┌──────────────────────────── 264 ┐ │
│ │ [i] Récentes        │  │ Stylo                            │ │ 72
│ │█[i] Encrage████████ │  │ ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~   │ │
│ │ [i] Croquis         │  │██Plume d'encrage█████████████████│ │ ← active
│ │ [i] Peinture        │  │██~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~██│ │
│ │ [i] Marqueurs       │  │ Stylo bille                      │ │
│ │ [i] Calligraphie    │  │ ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~   │ │
│ │ ─────────────────── │  │ Stylo technique …                │ │
│ │ [i] Mes brosses     │  │                                  │ │
│ │ [i] Importées       │  │                                  │ │
│ └─────────────────────┘  └──────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘   hauteur max = 100vh − 64
```
- **Panneau** : 440 px, `right: 20px`, `top: 52px`, hauteur au contenu bornée à `calc(100vh − 64px)` ; `--panneau` + `--flou`, rayon `--rayon` (14), padding 10 ; le caret suit l'icône qui l'a ouvert (Brosse, Gomme, plus tard Doigt).
- **En-tête 48 px** : titre 20 px/700 `--texte` ; bouton ⌄ 22 px cerclé (`--surface`) → menu Renommer · Partager · Toutes les bibliothèques (P2) ; à droite loupe et ＋ en 32×32 (glyphes 20 px `--icone`). ＋ → « Nouvelle brosse » · « Nouvelle famille » · « Importer un fichier… ».
- **Familles (148 px)** : rangées 40 px, gap 4, rayon 8, fond `--surface`, icône 16 + nom 13 px/600 ; active `--accent` + texte `--sur-accent` ; défilement propre. Découpage d'usine proposé : **Encrage** (Stylo, Plume d'encrage, Stylo bille, Stylo technique, Traceur technique, Trait monoligne) · **Croquis** (Crayon sec, Crayon gras, Fusain) · **Peinture** (Pinceau, Pinceau souple, Pinceau sec) · **Marqueurs** (Marqueur, Feutre à pointe souple, Surligneur) · **Calligraphie** (Plume calligraphique). En tête **Récentes** (8 dernières, épinglées en premier) ; sous un filet **Mes brosses** et **Importées** (masquée si vide).
- **Cartes (264 px)** : 72 px, gap 2, rayon 10 ; nom 12 px/600 à (10, 8) ; trait rendu 244×40 à partir de y = 26, sur fond transparent ; survol `--surface` ; active `--accent`, nom et trait en blanc ; focus clavier = anneau 2 px `--accent-texte`. Nom affiché SANS la lettre de raccourci (« Stylo (p) » → « Stylo ») ; raccourci dans l'infobulle.
- **Interactions** : tap = choisir, le panneau reste ouvert ; tap sur l'active = Studio (déjà `tools.ts:1778`) ; balayer à gauche (doigt/stylet) ou bouton « ⋯ » 24 px au survol souris = actions carrées 56 px : Partager · Dupliquer · Supprimer (rouge `--danger`), « Réinitialiser » à la place de Supprimer sur une brosse d'usine ; dans Récentes : Épingler · Aller à la famille · Retirer.
- **Appui long 450 ms / clic droit** : menu 220 px, rangées 40 px, libellé à gauche + icône à droite, groupes séparés par 8 px : Renommer · Dupliquer · Épingler │ Réinitialiser │ Partager │ Supprimer. Même matériau sombre que les popovers (Procreate les a clairs : voir arbitrages).
- **Glisser-déposer** : appui long ou 6 px de déplacement souris → fantôme soulevé (ombre `--ombre-50`), espace pointillé à la destination — réutiliser `src/rowdrag.ts` tel quel ; survol 600 ms d'une famille = l'ouvre ; déposer = déplacer, ⌥ = copier (badge vert « + »). Échap annule (déjà dans `rowdrag`).
- **Recherche** : loupe, ou taper une lettre panneau ouvert → champ 32 px sous l'en-tête (« Chercher une brosse ») ; résultats en grille 2 × (126×64) nom + trait, puis rubrique « Familles » ; état vide « Aucune brosse de ce nom. » ; Échap vide puis ferme.
- **Clavier / a11y** : familles `role="tablist"`, brosses `role="listbox"` + `aria-selected` ; ↑↓ dans une colonne, ←→ d'une colonne à l'autre, Entrée choisit, Entrée sur l'active ouvre le Studio, F2 renomme, Suppr supprime avec toast « Brosse supprimée — Annuler ». `aria-label` = « Plume d'encrage, famille Encrage ». Cibles ≥ 40 px.
- **États vides** : « Mes brosses » vide → carte pointillée « Dupliquez une brosse ou touchez ＋ pour en créer une ».
- **On retire du panneau** : Taille, Opacité, Lissage (barre latérale + Studio), Mémoire (→ B), Réinitialiser (→ menu + Studio › À propos), pipette (→ bouton carré, B), pression (→ Studio › Stylet), le pied « nom-outil ».

**5. Priorité** — P0/M : deux colonnes + cartes nommées + familles FIXES + Récentes (dépend : vignettes 244×40 via `peindreGeometrie`, liste des 8 récentes et brosse active persistées — aujourd'hui l'active retombe sur le Stylo, `tools.ts:363`). P1/M : menus, balayage, glisser-déposer, épingles (dépend du registre ouvert, § Dépendances). P1/S : recherche. P2/L : vue des bibliothèques (pincer = `wheel` + `ctrlKey` au trackpad).

---

## B. Réglages rapides : barre latérale (taille, opacité, mémoire)

**1. Procreate** (`paint-smudge-erase/01-03`, `brush-library/01`) — barre ≈ 40 pt collée au bord gauche, à mi-hauteur : curseur
Taille en haut, bouton carré Modify (pipette par défaut, `interface-gestures.md:38`), curseur Opacité, puis annuler/rétablir. Aucune
lettre. Mémoire (`02`) : petits traits horizontaux GRAVÉS sur la piste, le bouton devient bleu quand il est sur un repère.
Pendant le glisser, une fenêtre d'aperçu montre la pointe et un « + » qui pose un repère ; retaper (« − ») l'enlève (`brushes.md` § Brush Size Memory).

**2. Encre** (`00-ecran-principal.png`, `index.html:4390-4430`, `tools.ts:1925-1956`) — barre 42 px : « T », Taille, bouton
réglages (ouvre le Studio), Opacité, « O », verrou d'épaisseur, mode ligne, accroche, annuler, rétablir. Pendant le glisser : pastille
texte « 34 px » (`.pastille-valeur`). Mémoire : 4 boutons dans le popover, qui retiennent TOUT le modèle de la brosse (`tools.ts:380-396`).

**3. Écart** — « T »/« O » ne disent rien à un peintre ; la taille se juge à l'œil, pas en « px » ; la mémoire est à deux panneaux
de la main qui dessine ; le bouton carré n'est pas la pipette, qui s'est retrouvée dans la bibliothèque.

**4. Spec**
- Retirer les étiquettes « T » et « O » (les infobulles restent).
- **Aperçu au glisser** : carte 112×112 px à x = 58 (8 px à droite de la barre), centrée sur le bouton du curseur ; `--panneau` + flou, rayon 12. Dedans : empreinte de la brosse à sa taille ÉCRAN réelle dans la couleur courante (plafonnée à 88 px, au-delà dessinée à 88 et la valeur fait foi), valeur 12 px en bas (« 14 px » / « 80 % »), bouton « + » 24×24 en haut à droite ; « − » si le bouton est sur un repère.
- **Repères** : traits 10×2 px `--texte-doux` sur la piste, 4 max par brosse et par curseur ; aimantation à ± 6 px ; bouton `--accent` quand il est posé sur un repère ; taper un repère y saute.
- **Bouton carré** : pipette par défaut (Procreate) ; préférence « Bouton carré : Pipette / Studio de la brosse » pour garder l'usage actuel (arbitrage).
- **Clavier** (manuel) : `[` `]` ± 5 %, `⌘[` `⌘]` ± 1 %, `⇧[` `⇧]` ± 10 %.
- On garde : la pastille (elle devient le pied de l'aperçu), les deux curseurs pilotables à deux doigts, les trois bascules et annuler/rétablir.

**5. Priorité** — P0/S : lettres retirées + aperçu. P1/S : repères — dépend d'un choix de sens : un repère Procreate retient UNE
valeur (taille ou opacité), notre mémoire retient la brosse entière. Proposition : repères = taille/opacité, et le besoin « jeu
complet de réglages » passe par « Dupliquer la brosse » (variante nommée), comme le conseille le manuel. Migration : chaque
emplacement plein devient une brosse dupliquée dans « Mes brosses » (dépend du registre ouvert).

---

## C. Bibliothèque de la gomme et du doigt

**1. Procreate** (`paint-smudge-erase/01`, `brushes.md` § 2) — Peindre, Doigt et Gomme ouvrent LA MÊME bibliothèque, ancrée sous
leur propre icône ; chaque outil retient SA brosse ; aucune option propre. L'opacité de la gomme se règle sur la barre latérale.

**2. Encre** (`03-gomme.png`, `tools.ts:1398-1405, 1821-1900`, `index.html:4372`) — le popover s'ouvre sous l'icône BROSSE, et
c'est elle qui s'allume (pastille bleue) en même temps que la Gomme ; la grille des 16 est affichée sans aucune tuile active et
un tap y sélectionne la BROSSE (on sort de la gomme sans le vouloir) ; trois rangées Gomme Pixel/Trait, Portée Calque actif/Tous les
calques, Échelle Toutes/Cette échelle (atténuée sous Pixel) ; opacité grisée. Le Doigt : bouton désactivé « à venir ».

**3. Écart** — rien ne dit que c'est le panneau de la gomme ; la grille est un piège ; deux boutons allumés ; trois réglages rares
promus au premier plan ; un bouton mort dans la barre, ce que la règle UX de Reda proscrit (« jamais d'état sans sortie »).

**4. Spec**
- Même composant que A, instancié par outil : titre « Gomme », caret sous l'icône Gomme ; seul le bouton Gomme porte `.ouvert` (la table `BOUTON_DE_POPOVER`, `tools.ts:955`, doit suivre l'outil et non le panneau).
- **Bandeau d'outil** sous l'en-tête, 44 px : contrôle segmenté 29 px « Pixel | Trait entier » (le socle segmenté existant du T9) + à droite un résumé cliquable 12 px `--texte-doux` « Calque actif · toutes échelles › » qui ouvre le Studio sur la section Gomme, où vivent Portée et Échelle. L'état reste VISIBLE, les réglages rares descendent d'un niveau.
- P0 : la colonne brosses ne montre que la carte « Gomme », active (plus de piège). P1 : bibliothèque partagée — choisir une carte donne sa FORME à la gomme sans quitter l'outil (dépend : gomme qui emprunte la géométrie d'une brosse, S d'après le comparatif).
- Doigt : **masquer `#btn-doigt`** tant que l'estompe n'existe pas ; le jour venu, même composant, titre « Doigt », sa propre brosse.

**5. Priorité** — P0/S (titre, caret, piège retiré, bandeau, Doigt masqué) ; P1/S (bibliothèque partagée).

---

## D. Brush Studio

**1. Procreate** (`brush-studio/01-06`, `brush-studio-settings/01-24`, `dual-brush/02-06`)
- **Plein écran, trois zones.** Nav ≈ 255 pt : « Brush Studio » ≈ 28 pt gras en haut à gauche, dessous l'aperçu du trait (deux pour une double brosse, une barre bleue verticale désigne celle qu'on édite) ; 14 sections, icône + libellé, rangées ≈ 52 pt, active = capsule bleue pleine. Réglages ≈ 430 pt, un ton plus clair. Drawing Pad ≈ 690 pt : pastille « ✎ Drawing Pad » (menu : effacer, tout réinitialiser, taille d'aperçu, 8 couleurs) ; « Cancel » en texte gris et « Done » en capsule jaune-orangé en haut à droite ; trait sur fond sombre.
- **Anatomie d'un curseur** (`01`, `02`) : libellé ≈ 15 pt à gauche, capsule grise ≈ 72×28 pt à droite (« 14% », « None », « Max », « Sharp ») sur la même ligne ; piste fine pleine largeur dessous, remplie en bleu jusqu'au bouton rond ; les curseurs bipolaires (Rotation, Speed › Size) partent du centre ; pas ≈ 66 pt ; en-têtes de groupe ≈ 16 pt semi-gras.
- **Autres contrôles** : listes de choix empilées (rangées ≈ 40 pt, active bleue + ✓ à droite : Rendering mode `11`, Input style `04`, filtering `06`, Cursor outline `17`) ; segmenté à icônes (Moving/Texturized `07`) ; interrupteurs à droite ; valeurs-liens bleues à droite (Blend mode `11`) ; graphes carrés (courbe 4×4 `16`, cercle de rondeur à nœuds bleu/vert `06`, quart de cercle d'inclinaison) ; « Edit » en capsule à droite d'une image source ; groupes repliables à chevron (`19`, `20`).
- **Saisie** (`brush-studio/02, 04, 05, 06`) : taper une capsule la passe au bleu et ouvre un popover clair ≈ 200×270 pt à flèche, titré du réglage, onglets à icônes [pavé | pression | inclinaison | rotation].
- **Éditeurs** (`05`, `09`, `10`) : Shape/Grain Editor couvrent zones 2 + 3 (Import · Auto repeat · Cancel · Done) ; Source Library en modale à onglets et recherche. **À propos** (`24`) : carte « Made by You » + date + signature, « Create new reset point », « Reset brush » avec date du point.

**2. Encre** (`02-brush-studio.png`, `index.html:2854-3066, 5814-5829`, `brushstudio.ts:1098-1635`) — modale 880×520 centrée sur le
dessin ; barre « Studio de brosse — Stylo » 17 px + « × » ; colonnes 176 / souple / 344. Nav : 8 libellés texte 12 px (Propriétés,
Apple Pencil, Stabilisation, Effilage, Grain, Dynamique, Dynamique de couleur, Forme ; + Gomme sous la gomme). Centre : titres en
CAPITALES 11 px, 28 paragraphes au total, rangées libellé 96 px / curseur / valeur en police mono 56 px, boutons-bascules texte
(« Pression → épaisseur », « Cette brosse / Toutes », « Rond / Rectangulaire »). Droite : « Bloc d'essai — trace ici » + Effacer,
toile crème `--papier` avec marge. Pas d'aperçu de brosse, pas d'Annuler, pas d'À propos ; « Propriétés » redonne Taille et Opacité
et affiche les bornes en lecture seule.

**3. Écart**
- **La prose** : la section Apple Pencil empile 4 paragraphes, Dynamique de couleur 5 ; vocabulaire de laboratoire (ruban, compositing, test de profondeur, leçons, Mo). Un artiste lit un rapport, pas un instrument.
- « Apple Pencil » dans une application web où Reda dessine à la Wacom.
- Tout est petit : textes 11-12 px, bloc d'essai de 324 px utiles, colonne de réglages ≈ 340 px.
- Nav sans icône ni aperçu ; aucune annulation (chaque cran est définitif) ; valeurs en chasse fixe ; aucun mot aux extrêmes.
- Du GLOBAL dans l'éditeur d'UNE brosse : onglet « Toutes » (courbe globale) et Prédiction (« réglage GLOBAL, contrairement au reste », l'avoue le texte).
- Contrôles hétérogènes : des boutons texte là où Procreate met interrupteurs, listes cochées ou segmentés.

**4. Spec**
```
┌──────────── 232 ┬──────────────────── 440 ┬─────────────────────────────────── 648 ┐
│ Studio de brosse │ Effilage                 │ (✎ Bloc d'essai)      Annuler [Terminé]│ 56
│ ~~~~~~~~~~~~~~~~ │  o━━━━━━━━━━━━━━━━━━━━o  │                                        │
│ Plume d'encrage  │ Lier les deux bouts  (●) │   toile pleine hauteur, fond du        │
│                  │ Début            [×0,5]  │   document, trait à la couleur         │
│ [i] Stabilisation│ ━━━━●━━━━━━━━━━━━━━━━━━  │   courante                             │
│█[i] Effilage████ │ Fin              [×1,4]  │                                        │
│ [i] Forme        │ ━━━━━━━━●━━━━━━━━━━━━━━  │                                        │
│ [i] Grain        │ Pointe            [Fine] │                                        │
│ [i] Dyn. couleur │ ●━━━━━━━━━━━━━━━━━━━━━━  │                                        │
│ [i] Dynamique    │                          │                                        │
│ [i] Stylet       │                          │                                        │
│ [i] Propriétés   │                          │                                        │
│ [i] Aperçu       │                          │                                        │
│ [i] À propos     │                          │                                        │
└──────────────────┴──────────────────────────┴────────────────────────────────────────┘
```
- **Coquille** : `inset: 0`, opaque ; nav 232 px `--charbon-plein` ; réglages 440 px, un ton plus clair (`--surface` sur `--charbon-plein`) ; pad = le reste (648 px à 1320). Sous 1100 px de large, nav réduite à 64 px (icônes seules + infobulles).
- **Nav** : titre 24 px/700 à (16, 18) ; aperçu 200×44 (le rendu des cartes de A) + nom 12 px/600 ; sections 44 px, icône 18 + libellé 14 px/500, rayon 8, active `--accent`. Ordre Procreate, restreint à ce qui existe : (Gomme) · Stabilisation · Effilage · Forme · Grain · Dynamique de couleur · Dynamique · Stylet · Propriétés · Aperçu · À propos de cette brosse. Pas de section vide (ni Tracé, ni Rendu, ni Mélange humide, ni Matériaux, ni « à venir »).
- **Barre du pad (56 px)** : pastille « ✎ Bloc d'essai » 32 px (capsule `--surface`) → menu Effacer le bloc · Réinitialiser tous les réglages · Taille de l'aperçu · 8 pastilles de couleur d'essai ; à droite « Annuler » (texte 15 px `--texte-doux`) et « Terminé » (capsule 32 px `--accent`, 15 px/600 blanc).
- **Pad** : pleine hauteur, sans marge ni cadre, fond = couleur du papier du document (on juge l'encre sur son vrai fond) ; frotter à trois doigts efface aussi.
- **Rangée-curseur (60 px)** : ligne 1 de 24 px = libellé 15 px `--texte` à gauche + capsule 64×24 à droite (`--surface-haute`, 13 px, chiffres tabulaires, pas de mono) ; ligne 2 = piste 4 px pleine largeur, remplissage `--accent`, bouton 16 px. Extrêmes en mots : « Aucun », « Max », « Fine »/« Franche » ; bipolaires avec repère central et remplissage depuis le centre.
- **Capsule = bouton** : popover 220 px à flèche, titre du réglage 15 px/600, champ + pavé 3×4 (touches 40 px) ; Entrée valide, Échap annule. Onglets pression/inclinaison seulement pour un réglage qui les accepte (aucun aujourd'hui → pas de barre d'onglets).
- **Autres contrôles** : 2 options → segmenté 29 px ; ≥ 3 → liste de rangées 40 px cochées ; on/off → interrupteur 44×26 à droite ; en-têtes de groupe 15 px/600, casse normale, 20 px au-dessus.
- **Aide** : zéro paragraphe. Un « ⓘ » 18 px sur un en-tête ouvre une bulle de deux lignes au plus ; les refus techniques (« pas possible chez nous… ») quittent l'interface pour le manuel ; une lecture de matériel reste en ligne grise 12 px sous son curseur (« Inclinaison lue : 38° max »).
- **Annuler / Terminé** : instantané de la brosse à l'ouverture (même contenu qu'un emplacement mémoire, `capturer()`/`appliquer()` existent dans `tools.ts`) ; Annuler le réapplique et ferme ; Terminé ferme ; Échap = Terminé (rien ne se perd, comme aujourd'hui).
- **Hors du Studio** : courbe globale (« Toutes ») et Prédiction → Actions › Préférences › « Pression et lissage », comme Procreate.
- **a11y** : `role="dialog"`, focus sur la section active, `aria-valuetext` (« 14 pour cent »), capsule `aria-haspopup="dialog"`, navigation ↑↓ dans la nav.

**Contenu section par section**

| Section (nouvel ordre) | Réf. Procreate | Contenu refondu | Retiré |
|---|---|---|---|
| Gomme (gomme seule) | — | Mode (segmenté Pixel / Trait entier) ; Portée (liste : Calque actif, Tous les calques) ; Échelle (liste, atténuée sous Pixel + ligne grise « agit en Trait entier ») | 3 paragraphes |
| Stabilisation | settings `02` | groupes StreamLine (Quantité) · Stabilisation (Quantité) · Filtrage du mouvement (Quantité, Expression) ; lecture grise « Retard : 3 px » | 3 paragraphes, Prédiction |
| Effilage | settings `03` | piste à deux bouts (début/fin) + « Lier les deux bouts » (interrupteur) + Début, Fin, Pointe | 3 paragraphes |
| Forme | settings `04`, `06` | Embout : liste Rond / Droit | 1 paragraphe |
| Grain | settings `07`, `08` | Quantité, Échelle ; grisés sur le surligneur avec une ligne grise | 3 paragraphes |
| Dynamique de couleur | settings `13`, `14` | « Variation par trait » : Teinte, Saturation, Luminosité, Obscurité, Secondaire ; « Pression → couleur » : Secondaire ; bande d'aperçu | 5 paragraphes |
| Dynamique | settings `15` | « Vitesse » : Taille (bipolaire) | 3 paragraphes |
| Stylet (ex-Apple Pencil) | settings `16`, `17` | « Pression » : courbe carrée 280 px + Taille (interrupteur, ou curseur si `thinning` s'expose) ; « Inclinaison » : quart de cercle du seuil + Taille ; lecture du matériel | 4 paragraphes, onglets Portée |
| Propriétés | settings `18` | « Comportement » : Taille max / min, Opacité max / min, ÉDITABLES | Taille et Opacité courantes |
| Aperçu (nouveau) | settings `23` | carte du trait (celle de A) + Taille de l'aperçu | — |
| À propos (nouveau) | settings `24` | Nom (éditable si personnelle), Créée le, Auteur, « Créer un point de réinitialisation », « Réinitialiser la brosse » + date du point | — |

**5. Priorité** — P0/M : purge de la prose + anatomie des rangées (CSS + `brushstudio.ts`, aucune dépendance). P0/M : plein écran,
nav à icônes, aperçu, Annuler/Terminé. P1/S : saisie numérique. P1/S : Propriétés éditables, Aperçu, À propos (le NOM dépend du
registre). P2 : éditeurs de forme/grain, double brosse — pas avant un moteur à tampons (voir le comparatif).

---

## E. Import et partage de brosses

**1. Procreate** (`brushes-share/01, 03`, `brush-library/06, 07, 14`) — ＋ › Import from Files (`.brush`, `.brushset`,
`.brushlibrary`, `.abr`) ; ouvrir un fichier depuis Files ; glisser-déposer entrant. Export : balayer › Share (`.brush`), famille ›
Share (`.brushset`), ou soulever une carte et la déposer dans Files (`03` : carte soulevée, badge vert). Brosse seule → famille
« Imported » ; famille importée → en haut.

**2. Encre** — rien : aucun format, aucun point d'entrée (aucune occurrence dans `src/` ni `index.html`).

**3. Écart** — une brosse réglée pendant une heure ne peut ni se sauvegarder, ni se donner, ni survivre à un changement de navigateur.

**4. Spec**
- **Formats maison** : `.encrebrosse` = JSON `{format:"encre-brosse", version:1, nom, famille, base, courbe, dyn, stab, tilt, couleur, bornes, auteur, creeLe}` (le contenu d'un `Preset`, `tools.ts:584`, plus l'identité) ; `.encrebrosses` = `{format:"encre-famille", version:1, nom, brosses:[…]}`. Lecture stricte : chaque valeur ramenée aux bornes du modèle, clés inconnues ignorées, 1 Mo max.
- **Importer** : ＋ › « Importer un fichier… » (`accept=".encrebrosse,.encrebrosses"`) ; déposer un fichier sur le panneau ouvert (zone `--accent-voile`, « Déposer pour importer ») ; toast « 3 brosses importées — Voir » ; nom en double → suffixe « 2 ».
- **Partager** : action Partager (balayage, menu, menu ⌄ d'une famille) → `navigator.share({ files })` si le navigateur le permet (Safari iPad), sinon téléchargement.
- **`.brush` Procreate** (archive zip : `Brush.archive` + formes/grains PNG) : P2/L, correspondance partielle (nom, bornes, StreamLine, effilage, pression) ; formes et grains non rendus par le ruban. `.abr` : non.

**5. Priorité** — P2/M (maison), P2/L (`.brush`) ; dépend du registre ouvert.

---

## Dépendances techniques

1. **Registre ouvert de brosses** (bloquant pour créer, dupliquer, renommer, supprimer, importer, Mes brosses) : `BrushKind` est une union fermée qui indexe neuf sites (`Record<…, true>` des cinq modules de réglage + quatre dans `tools.ts`, `pressure.ts:76-82`) ; il faut un identifiant ouvert, une table `{id, nom, famille, dérivéeDe, réglages}` persistée (IndexedDB, hors chemin chaud), les 16 d'usine en lecture seule réinitialisables. **L**.
2. **Vignettes 244×40** : même `peindreGeometrie` et même `shapePressureDe(cle)` que B4, toile plus large, rendu blanc sur l'active ; cache par signature existant. Le grain reste invisible (canvas 2D). **S**.
3. **Persistance** de la brosse active et des 8 Récentes (`localStorage`, lu au démarrage). **S**.
4. **Instantané du Studio** pour Annuler : `capturer()`/`appliquer()` du modèle de mémoire. **S**.
5. **Bancs** : 9 fichiers visent les sélecteurs actuels (`#brosses .grille`, `#btn-pipette`, `#studio-sections`, `#studio-pad` — dont `bancs/banc-brosses.mjs`, `banc-vignettes.mjs`, `pilote.mjs`, `atelier/poste.mjs`) : garder ces ids ou poser des `data-*` stables et migrer les bancs dans la même tranche.
6. **Chemin chaud** : tout ceci est du DOM hors pointeur→pixel ; seule contrainte, ne jamais repeindre les vignettes pendant un trait (déjà le cas : panneau fermé = passe court-circuitée).

## Ordre proposé

| # | Tranche | Page | Prio | Effort |
|---|---|---|---|---|
| 1 | Studio : prose retirée, rangées à capsule, en-têtes, interrupteurs/segmentés | D | P0 | M |
| 2 | Studio plein écran, nav à icônes + aperçu, Annuler/Terminé, globaux vers Préférences | D | P0 | M |
| 3 | Bibliothèque : deux colonnes, cartes nommées, familles fixes, Récentes, brosse active persistée | A | P0 | M |
| 4 | Popover allégé (réglages, pipette, pression sortis) ; bouton carré = pipette | A, B | P0 | S |
| 5 | Gomme : panneau titré, caret juste, piège retiré, bandeau Pixel/Trait ; Doigt masqué | C | P0 | S |
| 6 | Barre latérale : lettres retirées, aperçu de pointe au glisser | B | P0 | S |
| 7 | Saisie numérique par capsule ; Propriétés éditables ; Aperçu ; À propos | D | P1 | S-M |
| 8 | Registre ouvert : créer, dupliquer, renommer, supprimer, Mes brosses | A | P1 | L |
| 9 | Menus, balayage, glisser-déposer (`rowdrag.ts`), épingles ; recherche | A | P1 | M |
| 10 | Repères de mémoire sur la piste (+ migration des emplacements en brosses dupliquées) | B | P1 | S |
| 11 | Import/export `.encrebrosse(s)` ; gomme à forme empruntée | E, C | P2/P1 | M |
| 12 | Import `.brush` partiel ; vue des bibliothèques ; double brosse | E, A | P2 | L |

## Arbitrages à soumettre à Reda

1. Bouton carré de la barre latérale : pipette (Procreate) ou Studio (usage actuel) ? Proposition : pipette + préférence.
2. Mémoire : repères taille/opacité (Procreate) plutôt qu'instantané complet ; les jeux complets deviennent des brosses dupliquées ?
3. « Terminé » en accent bleu de l'app, ou jaune-orangé comme Procreate ?
4. Bloc d'essai sur le papier du document (proposé) ou sur fond sombre (Procreate) ?
5. Menus contextuels sombres (cohérence de l'app) ou clairs (iOS/Procreate) ?
6. Masquer le Doigt jusqu'à l'estompe, plutôt que le laisser grisé ?

## TL livré (13/10) — la bibliothèque à deux colonnes, choix de goût laissés à Reda

Le panneau de la Brosse s'appelle « Bibliothèque » : à gauche les familles (Récentes, Encrage, Croquis, Peinture,
Marqueurs, [Aérographe], puis sous un filet Mes brosses ; une famille vide est masquée), à droite une carte par
brosse, son NOM et son TRAIT rendu ; carte active en bleu plein. Tap = choisir (au relâché), le panneau reste ouvert ;
tap sur l'active = Studio. Appui long, clic droit ou touche Menu : Renommer · Dupliquer · Partager · Réinitialiser ·
Supprimer (perso, deux temps) — les fonctions de L1/L2a, rien de neuf côté données. La brosse active et la famille
ouverte reviennent au rechargement (avant : toujours le Stylo). Clavier : ↑↓ dans une colonne, ←→ entre colonnes,
Entrée choisit, Échap ferme. Banc neuf `banc:biblio-colonnes` (base 42 KO → patch 64/0/4).

Repris après la garde (Sonnet, aucun bloquant chemin chaud) : restauration d'une perso pendant un geste (attend le
repos, sans toast) ; Dupliquer verrouillé pendant un geste ; tap sur une autre carte menu ouvert = ferme seulement
(convention TP2) ; messages courts sans lettre de raccourci ; écriture `localStorage` seulement au changement ;
appui orphelin abandonné au `blur` ; focus rendu à la carte après une action du menu ; contre-preuve tautologique
remplacée ; 12 cas neufs, dont 7 prouvés rouges sans leur correctif.

Rangé pour la tranche suivante (popover allégé + carré pipette) : sous les colonnes, une rangée « Réglages ⌄ »
repliée (Taille, Opacité, Lissage, Mémoire, Réinitialiser, Gérer, Exporter, Importer) et le pied (nom, pipette,
pression), inchangés.

À trancher :

1. **Familles de L1 gardées** (la Plume calligraphique reste dans Encrage ; pas de famille « Calligraphie ») ; pas
   d'onglet « Importées » (une brosse importée n'est pas distinguée).
2. **Une perso n'apparaît que dans « Mes brosses »** ; Dupliquer et Importer y mènent.
3. **Récentes et Mes brosses masquées tant qu'elles sont vides** ; les Récentes se réordonnent à l'ouverture, jamais
   sous le doigt.
4. **Choix au relâché** (et non plus au posé) — nécessaire pour que l'appui long sur l'active ouvre le menu et pas le
   Studio.
5. **Menu sombre** à gauche de la carte (Procreate les a clairs) ; Réinitialiser toujours actif, il dit le résultat.
6. **Colonnes de 520 px** de haut, pictogrammes de famille dessinés pour l'occasion.

Restes : balayage, glisser-déposer, épingles, recherche, F2/Suppr, familles éditables (P1) ; grain invisible sur
les vignettes ; la pastille de la Brosse reste allumée quand le panneau pointe la Gomme (tranche gomme) ; toutes les
cartes sont peintes à l'ouverture (6 ms pour 16) ; `banc-harmonie` cassé à HEAD, indépendant (il cherche
`Record<CleDyn, …>` alors que `dynamics.ts` déclare `Record<CleUsine, …>`).

## TL2 livré (14/10, 62a987c) — popover allégé, bouton carré = pipette

Le popover ne garde que les familles et les cartes (et, sous la gomme, ses rangées Pixel/Trait, Portée, Échelle).
Le repli « Réglages » et le pied partent ; chaque fonction a une maison qui agit :

| Ancien contrôle | Nouvelle maison |
|---|---|
| Taille, Opacité | barre latérale + Studio › Propriétés |
| Lissage | Studio › Stabilisation |
| Pression | Studio › Stylet |
| Mémoire (4 emplacements, gomme comprise) | Studio › Propriétés › Mémoire (Enregistrer / Rappeler / Oublier) |
| Réinitialiser | menu de carte + menu du Bloc d'essai |
| Gérer, Partager la brosse | menu de carte (+ « + » › Dupliquer) |
| Partager la famille / toutes, Importer | « + » |
| Nom de l'outil (pied) | supprimé (la carte bleue le dit) |
| Studio de la gomme | rangée « Studio de la gomme › » sous les rangées de la gomme |

Le bouton carré de la barre latérale arme la pipette (allumé + `aria-pressed`) ; sorties : prise, Échap, re-tap,
menu rapide. Le Studio s'ouvre en retouchant la carte active. Garde : RAS chemin chaud, 6 correctifs pris (mémo de
la mémoire, menu « + » fermé si l'outil change, trois bancs durcis). Banc neuf `banc:popover-allege` 3/19 → 27/0/6.

À trancher :

1. **Glyphe carré** (comme Procreate), pas de pipette dessinée ; titre « Pipette ».
2. **Pas de préférence « bouton carré : Studio »** — facile à ajouter si besoin.
3. **Mémoire = groupe de Propriétés**, boutons à verbes ; l'emplacement courant est allumé en bleu (son bouton dit
   alors « Oublier »). Les repères de mémoire sur la piste (Procreate) restent la tranche 10.
4. **Partage famille / toutes dans le « + »** (pas de menu de famille pour l'instant).
5. **Un nom vide validé par Entrée** est refusé et annoncé (Échap reste l'annulation muette).

Restes : section À propos ; la pastille de la Brosse reste allumée sous la gomme (tranche gomme) ; lettres T/O de la
barre latérale (tranche 6) ; le carré ne s'active pas au clavier (dette commune de la barre) ; `visite-ui` et
`corpus-maladresse` adaptés mais non rejoués.

## TG livré (14/10, 74dfed6) — le panneau de la Gomme

Sous la gomme, le popover s'intitule « Gomme » ; seule l'icône Gomme est allumée (caret sous elle, même au clavier
panneau ouvert). Les familles et cartes de brosses et le « + » sont cachés : le piège (un tap qui faisait quitter la
gomme) est retiré. Bandeau : segmenté « Pixel | Trait entier » + résumé « Calque actif · toutes échelles › » qui
ouvre le Studio sur la section Gomme, où vivent maintenant Portée et Échelle (atténuée sous Pixel). Une seule carte
« Gomme », active ; la retoucher ouvre le Studio. Le panneau fait 172 px de haut au lieu de 720. Défaut ancien
corrigé au passage : un clic sur l'Échelle grisée la changeait quand même (Chrome transmet `pointerdown` à un bouton
désactivé — à surveiller sur les autres boutons qui agissent au posé). Banc neuf `banc:panneau-gomme` 19 KO → 32/0/8.

À trancher :

1. **Une famille « Gomme » non cliquable** à gauche (plutôt qu'aucune colonne) ; le « + » masqué sous la gomme
   (l'import reste au panneau de la Brosse et au dépôt de fichier).
2. **« Trait entier »** partout (panneau et Studio), un seul mot pour le même mode.
3. **Résumé à droite du bandeau**, en texte doux, plutôt qu'une rangée « Studio de la gomme › » (retirée).
4. **La carte Gomme ouvre le Studio sur sa dernière section** (comme une brosse) ; le résumé, toujours sur Gomme.

Restes : bibliothèque partagée où une carte donne sa FORME à la gomme (P1) ; mode de la gomme non persisté (comme
avant) ; Doigt toujours masqué jusqu'à l'estompe ; la repeinte de la carte au changement d'écran n'a pas de banc.

## TS livré (14/10, db73c99) — la barre latérale

Les lettres « T » et « O » sont retirées (les infobulles restent). Pendant le glisser de la Taille ou de l'Opacité, une
carte 112×112 s'ouvre à côté de la barre, centrée sur le pouce : l'empreinte de l'outil à sa taille ÉCRAN, dans la
couleur et l'opacité courantes, plafonnée à 88 px (la valeur au pied fait foi). Fondu de 140 ms au relâché. Au clavier
(`[` `]` `⌘[` `⇧[` …), la carte s'allume ~600 ms. Mesurée contre de vrais traits : rond 17 → Ø 17,03 ; plume plate
24 → carré de 24 ; gomme Pixel 20 → efface 18,5. Défaut ancien corrigé au passage : en Pixel, l'anneau de la gomme sur
la toile était deux fois trop grand (rayon = taille) ; il a maintenant le diamètre de ce qu'elle efface. Banc neuf
`banc:barre-laterale` 10/38/3 → 47/0/4 ; coût A/B en dessinant pendant le glisser : mêmes frames, CPU +5,8 %.

À trancher :

1. **L'empreinte sur le papier du document** (damier quand le fond est masqué), plutôt que sur le fond sombre du panneau.
2. **Embout plat dessiné en carré**, trait doux en dégradé radial, gomme en disque gris (2 × taille en Trait entier,
   la zone qu'elle touche).
3. **Le toast « Taille 14 px » ne parle plus qu'en plein écran** (barre masquée) : ailleurs, la carte suffit.
4. **Carte décalée pour rester dans la fenêtre** près des bords haut et bas (elle ne suit plus exactement le pouce).
5. **Pas de rubrique dans l'Aide** pour l'aperçu.
6. **L'anneau de la gomme Pixel réduit de moitié** : il dit enfin la largeur effacée — réversible si l'ancien te
   manque.

Restes : repères de mémoire gravés sur la piste et « + » de la carte (P1, dépend du sens de la mémoire) ; flou de fond
de la carte retiré (coût par image en dessinant à deux mains) ; dessin à deux mains réel (un doigt sur le curseur, le
stylet sur la toile) jamais joué sur l'Air — le headless ne mesure pas le GPU.

## Gomme comme Procreate livrée (14/10) — choix de goût tranchés, à confirmer par Reda

- **Une seule bibliothèque** : sous la Gomme, les mêmes familles et cartes que sous Peindre ; un tap donne sa FORME à la gomme (fuseaux, pointe, pression, lissage) sans changer d'outil ni toucher la brosse de peinture. La carte « Gomme » reste le défaut, et le rayon « Gomme » est en tête.
- **Bout carré → arrondi sous la gomme** (Marqueur, Surligneur, Calligraphie…), annoncé par une ligne : la découpe et l'export vectoriel ne savent pas encore un bout carré (sinon : encre qui revient au relâché, ou jamais gommée au PDF/SVG). Le bout carré reste possible par Studio › Embout « Rectangulaire », qui garde sa bande (refus nommé). Suite propre : découpeur du contour carré (tranche à part).
- **Taille propre à la gomme**, quelle que soit la carte ; une carte prise sous la gomme n'entre pas dans les Récentes ; pas de menu d'appui long sous la gomme.
- **Retoucher la carte active** ouvre le Studio de la gomme : il règle la carte Gomme ; sous une forme empruntée, ses réglages de forme sont atténués, avec « Sans effet : la gomme suit « X » ».
- **Trait entier** : cartes atténuées (cliquables, le choix vaut pour le retour en Pixel) + une ligne qui dit pourquoi.
- **Mémoires** : la brosse de la gomme et le mode Pixel | Trait entier sont retenus d'une séance à l'autre ; sous la gomme, le panneau rouvre le dernier rayon vu sous la gomme.
- **Aérographe emprunté** : gomme ronde à bord dur (ni grain, ni opacité, ni bord doux sous la gomme).
- **Opacité de la gomme : NON faite** — l'effacement est binaire (profondeur pendant le geste, découpe au relâché) ; une gomme à 50 % = gomme soustractive translucide dans le flux ordonné, parité tuiles/exports/vignettes, bandes à vie, nouvelle règle « aperçu = résultat » : plusieurs tranches en zone minée.

Constats laissés hors tranche : **B58** (la gomme pixel n'efface pas proprement au PDF/SVG, préexistant) ; bout ROND d'un trait de Marqueur qui finit sur une pause (préexistant, peinture comme gomme) ; l'anneau de la gomme sur la toile reste un cercle. Étape 0 : les 16 KO de `banc-gomme-stylet` étaient un banc périmé (événements sans horodatage depuis A38), pas le produit — leçon 213.
