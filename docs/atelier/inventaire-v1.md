# Inventaire V1 — où en est Encre Infinie (04/11, après T11d)

> Promis à Reda à la fin de la série Calques/Couleurs. Sources : `git log vague10-theme` depuis le 02/10 (108 commits,
> dont 66 de code), `docs/atelier/feuille-de-route-finalisation.md` (non cochée depuis début octobre — remise à jour
> avec cet inventaire), les études `docs/ui-procreate/1…7`, `docs/atelier/constats.md`. Pointe `vague10-theme` =
> 510f93f (code) ; `main` intact ; rien de déployé.
>
> **Prouvé** = un commit gardé (garde bloquante PASSE) avec un banc rouge → vert. **À revérifier** = marqué ouvert
> dans un registre, mais peut-être fermé sans que le registre ait suivi (`constats.md` n'est plus tenu depuis le
> 01/10 : A28, A34, A36, A57, A62 y sont « à faire » alors que leurs correctifs sont committés).

## 1. En une phrase

L'interface de Calques et Couleurs est FINIE au niveau de Procreate (étude 2 : 11 tranches sur 11), la bibliothèque
de brosses et la barre latérale aussi (étude 1 : 6 tranches P0 sur 6) ; mais la V1 « testeurs » décidée le 02/10
n'est PAS finie : trois chantiers de fonctions (pot de peinture, Dégradé, calque-image) sont arrêtés depuis le
01-02/10, une moitié des pages d'interface (Galerie, Ajustements, Sélection/Transformation, Guides, Texte,
QuickMenu) attend sa refonte, et le gate ressenti de Reda n'a pas eu lieu.

## 2. Livré depuis le 02/10 (prouvé)

**Bloc 1 — bugs et exports**
- A84 (84ad10d) remettre une sélection à sa place ne modifie plus le dessin ; A62 en 7 tranches (b34b3b6 →
  faa8690) : Verrou alpha et écrêtage qui survivent à toutes les fusions, dans les chunks, les tuiles, les meshes,
  l'export et le rejeu ; cache de scène tranche 1 (8a9f425) ; exports zoomés justes (91968b8, 53ce3f5, B58, B59,
  B59-bis, B59-quater, PDF en lentilles, finitions).

**Bloc 7 — l'interface page par page**
- Transversal : T2 tout panneau tient dans l'écran (e688d89) ; T1a Préférences en rangées (717ba87) ; T1b-1/2a/2b
  sans prose (c425304, f416f07, 9a2336c) ; T5 une seule langue (7608964) ; T3a interrupteurs/valeurs, T3b menus,
  T3c typographie 15/13/11 (e2bd170, 60eab19, 16142ea) ; A85 porte de l'Aide commune ; A86 opacité au clavier.
- Barre du haut et Repères : TB ordre de Procreate (32dbd73) ; TP1 pellicule des Repères (dd2013b) ; TP2 gestion à
  l'appui long (39b5757) ; barre étroite 320 px → iPad (fd7c589) ; petit écran (4992f25, 3d78510).
- Brosses (étude 1) : UI-2 Studio plein écran (d1126a8) ; TL bibliothèque à deux colonnes (93ee48b) ; TL2 popover
  allégé + carré = pipette (62a987c) ; TG panneau de la Gomme (74dfed6) ; TS barre latérale (db73c99) ; Gomme comme
  Procreate (7799f7a).
- Calques (étude 2) : T1 échelle de Procreate (2f213bb) ; T2 menu ancré (57e67ed) ; C1 dépôt exact (77c838e) ; T5
  fusion dépliée (7950a46) ; T6 menu de lot, Aplatir (5236fa5) ; T7 balayages (8364553) ; T10 clavier/ARIA
  (d0b6405) ; T11a mini-rangée, pincer-fusionner, Layer Select (d6ad7da) ; T11b touche O (1a4104c).
- Couleurs (étude 2) : T3 panneau 360 (cb5d688) ; T4 pipette annulaire (320f086) ; T8 Classique/Harmonie/Valeur
  (ea8a49f) ; T9 Palettes en cartes (6b1fff6) ; palette glissée exacte (f81ab2f) ; T10 bis (140862a) ; T11b appui
  long sur la pastille ; **T11c Color Companion réduit (5f606ef)** ; **T11d pipette au maintien (510f93f)**.

## 3. La V1 « testeurs » (décision de Reda du 02/10) — ce qui manque

| Pièce de la V1 | État | Reste |
|---|---|---|
| P0 — bugs ressentis fermés | partiel | voir § 4 ; registre `constats.md` à remettre à jour d'abord (une séance de tri) |
| P1 — trait irréprochable | partiel | A37 et A38 faits ; **encre sous la pointe dès la 1re image** (≈ 4 images invisibles au départ d'un trait effilé) ; A39 (lame/lasso qui tranchent le bulbe de départ) |
| P3 — pot de peinture (ColorDrop T4-T9) | **arrêté le 02/10** | T4 « le geste » RANGÉ avec le verdict de la garde (0 bloquant, 4 à corriger — 5edbe69) ; T5-T9 non commencés |
| P3 — outil Dégradé (G0-G9) | **spec seule** (d76aa5b, 30/09) | les 11 tranches et ses 15 questions de goût |
| P4 — calque-image | **arrêté au 01/10** | T0-T2 faits (magasin d'images, l'image entre au document) ; l'image n'est **pas encore affichée** (T3 rendu) ; A70 à traiter avant que des images soient posées |
| P6 — pages d'interface principales | partiel | § 5 |
| Dossier + gate ressenti de Reda | non commencé | dossier des arbitrages (≈ 60 décisions de Claude depuis le 03/11, chacune écrite dans son bandeau) |

## 4. Bugs et dettes ouverts (à revérifier un à un avant d'agir)

- **Rendu / moteur** : A44 2e moitié (opacité de calque et Multiplier absents des tuiles du champ lointain) ; A47
  (tuile qui rebouche une coupe étroite) ; A48 (meshes d'un calque écrêté) ; A49-A51 ; A55 (vues lentes de la
  signature) ; A60 (export legacy d'un cadre dense) ; A69 (trait ancien sous loupe caché par un translucide récent) ;
  A43 (saut de zoom direct hors bande).
- **Gomme / zoom profond** (registre du 29/09, sans doute partiellement couverts depuis) : A2, A4, A5, A6, A11-A14 ;
  A18/A19 (dette des bandes) ; A45 (legacy) ; A64-A66.
- **Données / sûreté** : A35 (export `.encre` d'un gros document qui ferme l'onglet — reproduit 2/2 le 01/10) ;
  A65 (calque supprimé en plein geste) ; A67 (importeur `.encre` hostile) ; A71.
- **Effets** : A34b (bruit, trame, glitch en zoom profond) ; grain qui peint la couleur du papier (`grain.ts:461`).
- **Lot UX de la séance 1** : A21, A23-A27, A29, A33, U10-U14 (une partie couverte par T1-T5 du bloc 7).
- **Bancs** : A58 (bancs sourds à la console), A61, A66, A73 ; prose : prémisse d'une contre-preuve typographique
  du Studio en échec (2 KO identiques sur la base, relevé le 04/11) ; qs-modificateurs : une contre-preuve
  complaisante (aimant éteint) et deux cas non joués faute de sonde.

## 5. Interface — par étude (`docs/ui-procreate/`)

| Étude | Fait | Reste |
|---|---|---|
| 1 Brosses, Studio, Gomme | 1-6 (P0) : Studio sans prose et plein écran, bibliothèque à deux colonnes, popover allégé, carré = pipette, Gomme, barre latérale ; 11 en partie (L2a : `.encrebrosse(s)`) | 7 saisie numérique par capsule, Propriétés, À propos ; 8 registre ouvert complet (Mes brosses) ; 9 menus, balayage, glisser, épingles, recherche ; 10 repères de mémoire sur la piste ; 12 import `.brush` |
| 2 Calques, Couleurs, Pipette | **T1-T11 : tout** | arbitrages E1-E5 à faire confirmer ; ⌥ + molette (zoom du disque, P2) |
| 3 Actions, Préférences, Galerie, barres | 1-3 ; barre du haut ; Préférences en rangées avec sous-pages « Pression et lissage » et « Contrôles gestuels » ; notification d'historique et HUD de vue (30/09) ; barre latérale ; Ciseaux/Cutter dans la Sélection | 4 onglets d'Actions À ICÔNES (ils sont en texte) ; 10 toast en pilule ; **12 Galerie plein écran** (c'est un popover de 880) ; 13 Infos du canvas en plein écran ; 14 Contrôles gestuels par fonction ; 15 retourner la VUE H/V (seule la sélection se retourne) ; 16-17 Galerie : lot, aperçu, piles ; 18 QuickMenu en pilules ; 19 |
| 4 Ajustements, Sélection, Transformation, Guides, Texte | P0 1-5 (menu lisible, focus du texte, glissé en px écran, U11, consignes) ; 8 menu en rangées ; 6 en partie (T3a-c) | 7 Ajustements C1 + C3 + croix ; 9 Courbes/Carte de dégradé ; **10 barre Sélection à deux étages** ; **11 barre Transformation à deux étages** ; **12 écran Guides modal** ; **13-14 Texte (création immédiate, compagnon, feuille Style)** ; 15-18 |
| 7 Barre et pellicule | TB, TP1, TP2, C1, barre étroite, petit écran | — |

## 6. Ordre proposé pour finir la V1 (Claude a le lead ; chaque tranche = garde + banc + commit)

1. **FAIT (04/11, soir)** — tri en tête de `constats.md` : ~40 constats clos cités par leur commit, 5 « couverts ? »
   à rejouer, 1 BLOQUANT (A35), une dizaine de MAJEURS (A4/A5 d'abord). Énoncé d'origine :
   **Tri des registres** (une séance, sans code) : `constats.md` relu contre `git log` ; chaque entrée close
   citée par son commit, les vraies ouvertes classées BLOQUANT / MAJEUR / mineur. C'est ce qui rend le critère 1
   de la V1 mesurable.
2. **Les BLOQUANTS du tri**, d'abord A35 (perte de données possible à l'export).
3. **Calque-image T3** — **T3a FAIT (05/11)** : l'image s'affiche de près à sa place d'ordre, ×1 → ×10¹² ; reste
   **T3b FAIT (06/11)** : bandes ≤ 2 ms/frame (gel du 4 096 supprimé), budget 160 Mo + LRU (jamais de trou), copie CPU
   rendue (vignettes seules), préchauffage par contexte, export d'une image jamais vue ; reste à jouer en Chrome visible
   le coût GPU réel d'une bande et de `generateMipmap` ; puis T4 (champ lointain : la photo y est retirée) — (l'image s'affiche) puis T4-T5 : c'est la fonction que Reda a demandée nommément
   (« importer des images et pouvoir calquer dessus »).
4. **ColorDrop T4** (reprendre le patch rangé + les 4 points de la garde), puis T5-T9.
5. **P1 : encre sous la pointe dès la 1re image**, puis A39.
6. **Interface, dans l'ordre d'usage** : Sélection et Transformation (barres à deux étages) → Galerie plein
   écran → Texte → Guides → Ajustements → onglets d'Actions à icônes → QuickMenu.
7. **Outil Dégradé** G0-G9.
8. **Dossier de gate** (arbitrages, gestes en langage courant) → les 10 minutes de ressenti de Reda → P7.

## 6 bis. Le critère de PROPRETÉ — la porte de P7 (Reda, 05/11)

« Avant d'aller chercher des bêta-testeurs il faut que le produit soit propre. » P7 ne s'ouvre que lorsque TOUT ceci
est vrai, vérifié et écrit dans le dossier de gate :

1. **Registre** : 0 BLOQUANT et 0 MAJEUR ouvert dans `constats.md` ; les « couverts ? » rejoués et rayés ou rouverts ;
   chaque mineur corrigé OU accepté nommément dans le dossier de gate (jamais oublié).
2. **Chaque outil joué par Claude dans le vrai Chrome** (autorisé le 05/11), à ×1 ET en zoom profond (≥ ×10¹²), y
   compris en vue dense : brosses, gomme (pixel et trait), lasso/sélection/transformation, pot, texte, guides,
   ajustements, calques, image, export/import, undo/redo. Un geste qui ne marche pas = constat MAJEUR.
3. **Console propre** sur une séance type (aucune erreur, aucun avertissement répété).
4. **Aucun bouton mort, aucun état sans sortie** (règle UX de Reda) ; habillage à parité Procreate.
5. **Bancs verts** (les rouges préexistants — gomme-echelle, mode-ligne — réparés ou leur prémisse corrigée). —
   **FAIT (05/11)** : gomme-echelle 17/0 (témoin CONFRONTÉ au pilote cb5d688, tous ses cas verts) ; mode-ligne 32/0
   (témoin relevé sur a4d4efb ; le neutre comparé à ≤ 0,25 près et non plus au bit : le lissage v2 d'A38 lit l'heure
   réelle des événements, deux relevés du même geste divergent de 0,07 px).
6. **Ménage** : worktrees anciens supprimés, banc de prose réparé. — **FAIT (05/11)** : 51 worktrees retirés (diffs
   archivés dans `.git/sauvegardes-worktrees/2026-11-05/`, voir son LISEZMOI ; gardés : `ct2` branche non poussée,
   le chantier en cours) ; `banc:prose` 1226/0/188 (prémisse « valeur à 12 px » alignée sur le juge). Note : Node
   refuse le port 4190 au `fetch` (port bloqué) — servir les bancs qui lisent par `fetch` sur un autre port.

## 7. P7 — vers les testeurs (inchangé, rien n'a bougé depuis le 02/10)

Décisions produit de Reda (compte, abonnement, galerie hébergée) ; étape 2 du plan (fluidité avec beaucoup de
calques : composite en cache — le cache de scène tranche 1 en est le début) ; étape 3 gel V1 ; étape 4 gate réduit,
merge `main` et mise en ligne **uniquement avec son feu vert**.
