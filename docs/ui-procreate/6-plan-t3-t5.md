# 6 — Plan T3+T5 : composants communs et vocabulaire (12/10)

Suite du bloc 7, après T2 (panneaux dans l'écran), T1a/T1b-1/T1b-2 (prose). Sources : audit
`5-audit-captures-reda-05-10.md` § 1 (écarts T3, T4, T5) et § 3 point 4 ; grammaire commune C1-C7 de l'étude 4.
Le socle existe déjà depuis T1a : `.ui-rangee`, `.ui-libelle`, `.ui-valeur`, `.ui-interrupteur`, `.ui-info`,
`.ui-bulle`, `poserLectures` (`src/panneau-ui.ts`). T3 le GÉNÉRALISE ; on ne crée pas un second système.

Une tranche = un sujet, garde bloquante, banc rouge sur la base puis vert, captures avant/après aux deux tailles
(1320×840, 1470×800), un commit, puis 2 minutes de ressenti de Reda.

## Ordre

1. **T5 — Vocabulaire** (finition, risque faible, se voit partout).
2. **T3a — Interrupteurs et capsules de valeur** : les 6 cases à cocher brutes restantes (`sel-rgl-fill`,
   `sel-rgl-ants`, `exp-fond`, `ref-dessus`, `tx-souligne`, `tx-majuscules`) + les cases construites en TS
   (Studio « Défaut · fixe », etc.) deviennent des `.ui-interrupteur` à droite de leur libellé ; chaque curseur
   (24 dans index.html, 6 en TS) affiche sa valeur en capsule sur la ligne du libellé (C5 « Libellé ····· valeur »),
   valeur en chiffres tabulaires et dans l'unité de l'artiste (%, px à l'écran, °).
3. **T3b — Menus à la place des `<select>`** : `exp-cadre`, `exp-format`, `exp-taille`, `rej-duree`,
   `pref-tap2..5` → rangée « Libellé ····· valeur ⌄ » qui ouvre une liste cochée (C7) ; clavier ↑/↓/⏎/Échap,
   `role=listbox`/`option`, focus rendu au déclencheur. Le `<select>` peut rester caché comme source de vérité si
   ça évite de toucher les lecteurs (`change` émis à l'identique).
4. **T3c — Typographie 15/13/11** : libellés 15, valeurs et lectures 13, notes 11, en jetons sur `:root`
   (`--t-libelle`, `--t-valeur`, `--t-note`) ; plus de 10 px dans les panneaux. T2 doit rester vert (aucun panneau
   ne redéborde) : c'est le risque de la tranche.

## T5 — lexique cible

Règle : une seule langue, le vocabulaire d'un artiste. Quand Procreate en français GARDE un nom de marque
(StreamLine, QuickShape, QuickMenu), on le garde aussi : c'est la parité, pas du jargon. Le texte ACCESSIBLE
(`title`, `aria-label`) suit la même règle que le texte visible. Les identifiants de code, les commentaires, les
clés de stockage et les noms d'événements ne bougent PAS.

| Aujourd'hui | Devient | Où (indicatif) |
|---|---|---|
| History | Historique | `palette.ts` (titre de l'historique des couleurs) |
| Polygonal | Polygone | `tools.ts` libellé, `index.html` bouton + `title` + Aide |
| Automatic N % | Automatique N % | `tools.ts`, `index.html` (bouton + largeur calibrée sur « Automatique 100 % ») |
| Alpha Lock | Verrou alpha | menu de calque `layerpanel.ts`, toasts |
| Feather (si affiché) | Contour progressif | barre de sélection |
| px monde | (unité de l'artiste : « px à l'écran » ou rien) | lectures visibles seulement |
| décades | « ×10 », « fois plus » ou rien | idem |
| vectorielles, bit, LOD, Voie R | phrase d'artiste, ou rien si la lecture ne sert à rien | `ajust.ts:3505` etc. |
| N — Normal (codes de mode de fusion) | Normal (le code part, ou en `title`) | liste des modes de fusion |
| ×298896681 | ×3·10⁸ (notation courte de l'échelle) | Repères, partout où une échelle brute s'affiche |
| Apple Pencil | Stylet | Studio, préférences de pression |

L'implémenteur dresse d'abord l'INVENTAIRE réel (texte visible + `title`/`aria-label`, index.html et chaînes TS),
et le joint au compte rendu. Ce qui n'est pas dans ce tableau mais trahit (anglais, jargon d'ingénieur, unité
interne) y entre avec sa proposition. Les cas de goût douteux sont listés pour Reda, pas tranchés en silence.

**Banc** : un oracle de vocabulaire dans `banc:prose` (chaque surface déjà ouverte par le banc, aux deux tailles) :
liste noire de mots (anglais et jargon ci-dessus) dans le texte visible ET les `title`/`aria-label` des éléments
visibles, liste blanche des marques gardées. Contre-preuve : réinjecter « History » dans le titre → le cas tombe.
Rouge sur la base, vert sur le patch. Les autres bancs qui CHERCHENT un libellé anglais (pilotes, sélecteurs par
texte) sont adaptés sans affaiblir leur assertion.

## T5 livré (12/10) — choix de goût laissés à Reda

Non modifiés par T5 (hors liste noire), à trancher :

1. **canvas / canevas / toile** : « Nouveau canvas », « Mon canvas », « Fond de canvas », une dizaine de `title`, et
   l'Aide qui écrit « canevas ». Proposition : **toile** (le mot de Procreate en français).
2. **Noms d'effets des Ajustements**, encore ceux du manuel anglais : Bruit (Clouds/Billows/Ridges → Nuages/Houle/
   Crêtes, Scale → Échelle, Additive → Additif), Lueur (Burn, Size), Flou de perspective (Positional/Directional),
   Trame (Full Color/Screen Print/Newspaper → Couleur pleine/Sérigraphie/Journal), Glitch (Artifact/Wave/Signal/
   Diverge, Block Size) ; préréglages de dégradé (Mystic, Breeze, Instant, Venice, Blaze, Neon, Mocha).
3. **Noms de thèmes** : Whiteboard, Carbon, Chill, Warm, Chalkboard, Blueprint.
4. **Échelle** : « ×3,0·10⁸ » (une décimale, comme la pilule de vue) plutôt que « ×3·10⁸ ».
5. **Unité « u »** dans les lectures d'Ajustements (« Flou 12 px écran (40 u) ») : la retirer, ou « 40 de dessin » ?
6. **« Halo d'affichage »** (le curseur visible) contre « Contour progressif » (le lexique pour Feather).
7. **« Effet pixel · … »** (remplace « Voie R ») : garder, ou supprimer ces deux lignes de limite.
8. **« Pas » de la grille** : Procreate dit « Taille de la grille ».
9. Gardés pour l'instant : « gomme vectorielle », « SVG (vectoriel) », « Solo », « Cutter », « Glitch »,
   « 🏠 Session », Regular/Bold (noms de styles de la police), « ×7.26 » à point décimal anglais dans la référence,
   chiffres d'ingénieur dans l'Aide (« 2,5 px/ms », « 240 Hz », « RGBA »).

Vu en passant, hors T5 : un bandeau sombre derrière le titre des panneaux Repères et Texte (base ET patch).

## T3a livré (13/10, e2bd170) — choix de goût laissés à Reda

6 cases → interrupteurs à droite (Remplissage, Hachures animées, Fond du canvas, Au-dessus de l'encre, Souligné,
Majuscules) ; 17 curseurs avec leur valeur sur la ligne du libellé (Sélection, Partager → Qualité, Référence, Guides,
Texte ×7, bibliothèque de brosses ×3, opacité du calque). Visibilité de calque = case (liste blanche). Oracle des
contrôles dans `banc:prose`. Suites techniques : constat A86.

À trancher :

1. **Unités** : « unités » pour le Pas (cf. T5 n° 5 et 8) ; Crénage/Approche en « % du corps » (Procreate et
   InDesign : nombre nu) ; taille et épaisseur du texte en « px » (px de dessin, comme les brosses).
2. **Style de la valeur** : texte simple dans les panneaux (poids 500 ; 400 aux Préférences) contre la pilule du
   Studio (64 px avec fond).
3. **Taille d'interrupteur** : 34×20 dans les panneaux, 44×26 au Studio — un seul gabarit en T3c ?
4. **Guides** : « Dessin assisté » / « Copies par rotation » (rangées 13 px × 44 px) laissent l'interrupteur 8 px
   avant le bord des rangées compactes voisines → T3c.
5. **« — »** pour une valeur sans objet (opacité sous la gomme, crénage hors d'une paire de lettres).

## T3b livré (13/10, 60eab19) — choix de goût laissés à Reda

8 `<select>` → rangée « Libellé ····· valeur ⌄ » + liste cochée (`src/menu-ui.ts`, le `<select>` caché reste la
vérité). Oracle des menus dans `banc:prose`. Le tap sur la toile qui ferme menu + panneau ne dessine pas.

À trancher :

1. **Chevron** « ⌄ » (caractère texte, petit et bas) ou icône dessinée.
2. **Largeur de la liste** : toute la rangée (actuel) ou compacte sous la valeur, à droite.
3. **Poids de la valeur** : 500 dans Partager, 400 aux Préférences (même question que T3a n° 2).
4. **Hauteurs** : bouton 28 px (rangées des gestes ~3 px plus hautes), lignes de liste 32 px.
5. **En-tête de groupe** « Impression (300 dpi) » à 11 px dans la liste des tailles.
6. **Tab dans la liste ouverte** : ferme sans choisir (une liste native garde l'option visée).

Restes techniques (non bloquants) : CSS mort `.ui-rangee > select` et `#actions select` ; pas de recherche par
lettre dans la liste ; ↑/↓ sur la rangée fermée pris par un texte en cours (Entrée/Espace ouvrent) ; `refleterMenu`
est un contrat pour tout futur code qui pose `select.value` sans `change` ; non vérifié : thème clair, iPad réel,
VoiceOver. Vu : le champ « Impression (dpi) » est encore une boîte blanche native → T3c.


## T3c livré (13/10) — choix de goût laissés à Reda

Jetons sur `:root` en rem (`--t-titre` 16, `--t-libelle` 15, `--t-valeur` 13, `--t-note` 11) : la préférence
« Taille du texte » (80-160 %) les fait toujours grandir. Libellés de rangée 15, valeurs, menus et lectures 13,
notes, en-têtes de groupe et alertes 11 ; plus rien sous 11 dans les panneaux (16 tailles à 10 et 9 px relevées,
les 6 boutons de la bibliothèque figés à 12 px en ligne suivent maintenant l'échelle). Champ « Impression (dpi) »
au style des champs de l'app ; interrupteurs de Guides au bord. Oracle typographique dans `banc:prose` (libellé =
15 × échelle, valeur = 13 × échelle, tout texte ≥ 11 × échelle ; contre-preuves 10 px et libellé à 13).

À trancher :

1. **Alertes en taille de note (11)** : « Anciennes restaurées », « ⚠ 2 absents · importe une fonte », « ⚠ Dessin
   gelé pendant le rejeu »… À 13, deux d'entre elles passaient sur deux lignes à 160 % (Couleurs 200 px, Texte
   280 px). Autres voies : raccourcir les textes, ou élargir ces panneaux en rem.
2. **Bandeau sombre derrière les titres de section** : vient de `.ui-entete { position: sticky; background:
   var(--panneau) }` (fond à 0,88 posé sur le panneau déjà flouté) ; en Texte, `#tx-compte` a en plus un fond
   opaque. Pas touché.
3. **Segments de la bibliothèque de brosses** à largeurs inégales (Portée 87 | 115, Échelle 81 | 121) ; à largeur
   égale « Tous les calques » n'a plus que 2 px de marge. À 160 %, les segments passent sous leur libellé.
4. **Sous-libellé du Studio** passé de 12 à 11 (note), ce qui rapetisse aussi « ⚠ Pression souris/doigt simulée ».
5. **Modes de Fusion et menus contextuels** Calque/Groupe à 13, comme des options de menu.
6. **Textes restés à 12** (l'oracle les accepte, ni libellés ni valeurs) : barres Sélection et Transformation,
   segments de Guides et alignement du Texte, boutons d'Ajustements, styles et actions du Texte, noms de brosse
   (pied de la bibliothèque, tête du Studio), `.lecture`/`.etat` du Studio, noms de calque/repère/document de la
   Galerie, `.ui-bulle`, `.ui-aide-lien`, pied de la courbe de pression, titre du QuickMenu, `dd` de l'Aide.

Restes (non bloquants) : à 160 %, « Impression (dpi) » sur deux lignes (déjà vrai avant), « Rejouer et enregistrer
(.webm) » déborde de son bouton, l'onglet « Palettes » dépasse le panneau (tous trois déjà vrais avant T3c) ; le ⓘ
de la Galerie à 11 (`#galerie button`) ; non vérifié : thème clair, iPad réel, VoiceOver.
