# 5 — Audit UI/UX sur les 27 captures de Reda (03/10), contre Procreate

> 05/10/2026, Claude. Consigne de Reda : « je veux vraiment que ça ressemble à Procreate ». Règle appliquée :
> **Procreate par défaut, apparence ET comportement.** On ne s'en écarte que si c'est impossible sur le web, ou sur
> décision de Reda (dossier).
>
> **Sources Encre** : `~/Downloads/localhost_2026-10-03_1231…1237*.png`, soit 28 fichiers dont un doublon
> (`123503 (1).png`). Elles sont numérotées 01-28 dans l'ordre des noms (`scratchpad/ui-audit/index.txt`).
>
> **Sources Procreate** : `docs/procreate-handbook/photos/` (509 captures). Écrans de référence :
> `actions/actions-preferences/01`, `adjustments/adjustments-interface/01`, `layers/layers-interface/01`,
> `layers/layers-blend/01`, `colors/colors-interface/01`, `brushes/brush-library/01`, `brushes/brush-studio/01`,
> `text/text-interface/01`.
>
> **Ce document COMPLÈTE les études 1 à 4** (maquettes chiffrées, ordre des tranches) : il ne les remplace pas.
> Il ajoute ce que les captures réelles révèlent.

## 1. Les cinq écarts transversaux (ce qui fait « pas Procreate » au premier regard)

| # | Écart | Procreate | Encre (captures) | Gravité |
|---|---|---|---|---|
| T1 | **De la prose dans les panneaux** | aucune phrase ; un libellé, une valeur, un contrôle | paragraphes d'ingénieur dans la Galerie (01), Partager (10), Préférences (11), Information (12), Aide (13), Ajustements (14-15), Repères (16), Guides (17-22), Texte (23) | **la plus visible** |
| T2 | **Des panneaux qui ne tiennent pas dans l'écran** | popover compact sous son icône, défilement interne, en-tête et onglets fixes | contenu du Studio HORS du cadre (03 « Inclinaison », 08 « Pression → couleur ») ; onglets d'Actions qui défilent avec le contenu (11-13) ; Préférences, Ajustements, bibliothèque de brosses (25, bas coupé) et liste des modes de fusion (27) plus hauts que l'écran | **bug** (03, 08) + gêne |
| T3 | **Des contrôles hétérogènes** | interrupteurs à droite, curseur fin + valeur en capsule, listes cochées, segmentés | cases HTML (« Assistance (calque actif) », « Rotationnel », « Défaut · fixe », Préférences), `<select>` natifs (Gestes, Cadre, Format), curseurs SANS valeur (Guides : Opacité, Épaisseur ; bibliothèque : Taille, Opacité, Lissage) | gêne |
| T4 | **Une typographie trop petite et dense** | libellés ~15 pt, valeurs ~13 pt, beaucoup d'air | 10-12 px presque partout (Repères 16, Guides 17-22, bibliothèque 24-25, Information 12) | gêne |
| T5 | **Des mots qui trahissent** | vocabulaire d'artiste, une seule langue | anglais : « History » (28), « Polygonal », « Automatic » (barre de sélection 15) ; jargon : « px monde », « décades », « vectorielles », « bit », « LOD » ; codes « N — Normal » (27), « ×298896681 » (16) | finition |

## 2. Page par page

| Page | Captures | Procreate | Écarts constatés | Tranche (études 1-4) |
|---|---|---|---|---|
| **Galerie** | 01 | écran PLEIN, vignettes sans cadre, titre + date, actions au balayage, « Sélectionner » en haut | fenêtre modale sur le dessin ; boutons texte Ouvrir/Dupliquer/Supprimer sur chaque carte ; vignette « Mon canvas » mal cadrée (bandes sombres, « ONEBLOOZ » coupé) ; méta qui passe à la ligne ; paragraphe d'avertissement en pied | Galerie plein écran (étude 3) |
| **Studio de brosse** | 02-09 | plein écran, nav à icônes + aperçu, capsules, Drawing Pad, Cancel / **Done orange** | modale 880×520 ; contenu hors cadre (03, 08) ; « Apple Pencil » ; nav texte ; lignes grises d'explication restantes ; « × » sans Annuler | **UI-2 EN COURS** (Terminé jaune-orangé, bloc d'essai sur le papier : choix de Reda du 05/10) |
| **Bibliothèque de brosses** | 24 | 2 colonnes : familles à icône \| cartes NOMMÉES avec leur trait ; AUCUN réglage dedans | puces texte « Récentes » + grille SANS NOM par famille + curseurs, Mémoire, Gérer, Exporter, Importer, pipette, pression dans le même panneau ; bas coupé (25) | UI-3 bibliothèque + UI-4 popover allégé (étude 1) |
| **Gomme** | 25 | même bibliothèque que la brosse, titre « Gomme » | le même popover que la brosse + trois rangées techniques (Pixel/Trait, Portée, Échelle) | UI-5 gomme (étude 1) |
| **Barre latérale** | toutes | deux curseurs, carré = pipette, annuler/rétablir ; rien d'autre | lettres « T »/« O » ; icônes verrou, perspective, aimant allumées en bleu sans explication | UI-6 (étude 1) + carré = pipette (décidé) |
| **Actions** | 10-13 | 6 onglets à ICÔNES (Ajouter, Canvas, Partager, Vidéo, Préfs, Aide) ; pages en RANGÉES ; Préférences = interrupteurs + 2 curseurs à valeur + liens « Pression et lissage », « Contrôles gestuels » | 4 onglets texte (Partager, Préférences, Information, Aide) qui défilent avec le contenu ; Ajouter, Canvas et Vidéo absents ; Préférences = 8 blocs de paragraphes, cases et menus natifs ; Partager mêle export, rejeu, document et référence avec leur prose | Actions (étude 3) |
| **Ajustements** | 14-15 | liste sobre sous la baguette, sans texte ; puis bande de valeur en haut + panneau en bas | deux paragraphes (« Corrections — vectorielles… », « Effets — rendus… ») + note en pied ; panneau plus haut que l'écran ; Sélection (S) allumée en MÊME TEMPS que la baguette (15) : deux outils actifs | Ajustements (étude 4) |
| **Repères** | 16 | pas d'équivalent (fonction propre à Encre) | rangées 10 px, zoom en nombre brut (« ×298896681 »), 3 petites icônes par rangée, paragraphe en pied | à concevoir « à la Procreate » : rangées 44 px, zoom lisible (×3·10⁸), actions au balayage |
| **Guides de dessin** | 17-22 | écran d'édition MODAL : bandeau des modes (Grille 2D, Isométrique, Perspective, Symétrie), curseurs Opacité / Épaisseur / Taille de la grille avec valeur, « Dessin assisté » en interrupteur, Annuler / Terminé | petit panneau ; un paragraphe par mode, deux fois (en haut et en pied) ; « Perspective » à part des autres modes ; case HTML « Assistance » ; curseurs sans valeur ; « px monde » | Guides (étude 4) |
| **Texte** | 23 | Actions › Ajouter › Ajouter du texte : la boîte apparaît, barre compagnon, Édition de style | panneau avec deux paragraphes et un bouton | Texte (étude 4) |
| **Calques** | 26-27 | rangées avec vignette (damier), nom, lettre du mode, case ; le mode de fusion se règle DANS le panneau (Opacité + liste de modes à icônes) | proche ; mais modes dans un popover séparé à codes (« N — Normal ») et en-têtes en CAPITALES ; liste plus haute que l'écran ; coches visibles sur les calques d'un groupe masqué (ambigu) | Calques (étude 2) |
| **Couleurs** | 28 | panneau ~360 pt, gros disque, Historique, palette en grille de carrés, 5 onglets à icônes sur UNE ligne en pied | panneau étroit, petit disque, « History » en anglais, case « Défaut · fixe », pastilles rondes, onglets texte sur DEUX lignes | Couleurs (étude 2) |
| **Barre de sélection** | 15 + captures du 04/10 | deux étages : modes en segmenté, actions en icônes libellées ; tout en français | une seule rangée longue ; « Polygonal », « Automatic 15 % » | Sélection / Transformation (étude 4) |
| **Barre du haut** | toutes | Galerie · Actions · Ajustements · Sélection · Transformation \| Brosse · Doigt · Gomme · Calques · Couleur ; RIEN d'autre | + Repères, Guides, Texte, Ciseaux, Cutter, « … » au milieu (arbitrage de Reda du 01/10 : les garder visibles) | **question à Reda** (§ 4) |

## 3. Ordre de travail proposé

L'ordre de l'étude 1-4 est gardé pour les pages. Trois tranches TRANSVERSALES passent devant : elles changent
l'impression de TOUTE l'app d'un coup, et elles allègent chaque page qui suit.

1. **UI-2 Studio plein écran** (en cours).
2. **T2 — Tout panneau tient dans l'écran** : défilement interne, en-têtes et onglets fixes, panneaux bornés à la
   fenêtre, ancrés sous leur icône avec la pointe. Plus aucun contenu hors cadre. Un banc vérifie chaque panneau à
   1320×840 et à 1470×800.
3. **T1 — La prose part** : tous les paragraphes quittent les panneaux. Ce qui est utile tient en une bulle « ⓘ » de
   deux lignes au plus, ou dans l'Aide. On passe les Préférences en rangées à la Procreate au même moment, puisque
   c'est là qu'il y a le plus de prose.
4. **T3+T5 — Les composants communs** (système C1-C7 de l'étude 4) : interrupteur, curseur à capsule de valeur,
   liste cochée, segmenté, menu à la place des `<select>`, typographie 15/13/11, vocabulaire tout en français et
   sans jargon.
5. Les pages, dans l'ordre des études : bibliothèque de brosses → popover allégé + carré pipette → gomme → barre
   latérale → Calques → Couleurs → Actions (6 onglets) → Galerie plein écran → Ajustements → barres
   Sélection/Transformation → Guides (écran modal) → Texte → QuickMenu → Repères.

Chaque tranche : garde bloquante, banc rouge → vert, captures AVANT/APRÈS (`bancs/atelier/visite-ui.mjs`), un
commit, puis 2 minutes de ressenti de Reda.

## 4. Décisions de Reda (05/10) : « ok, je suis tes recos »

1. **Barre du haut = celle de Procreate.** Guides va dans Actions › Canvas (interrupteur « Guide de dessin » +
   « Modifier le guide », comme Procreate). Texte va dans Actions › Ajouter › « Ajouter du texte ». Ciseaux et Cutter
   rejoignent les outils de la barre de Sélection. **Une seule exception : l'icône des Repères reste en haut**, parce
   que naviguer est vital sur une toile infinie et que Procreate n'a pas d'équivalent où la loger.
2. **Repères** : Reda « n'a pas trop compris ». Le panneau est au milieu, il MASQUE le canvas, et voler d'un repère à
   l'autre derrière lui « enlève toute la beauté du changement de caméra ». Reda : « fais ce qui te semble bon pour
   que je puisse l'utiliser facilement sans masquer le canvas ». → § 5.

## 5. Repères : une pellicule en bas, jamais devant le dessin

Référence Procreate la plus proche : la barre de l'**Assistant d'animation**. C'est une bande basse et fine, faite
de vignettes qu'on touche, et qui laisse le canvas entier visible.

```
┌─────────────────────────────── canvas : rien ne le couvre ────────────────────────────────┐
│                                                                                              │
│                                                                                              │
├──────────────────────────────────────────────────────────────────────────────────────────────┤
│ [＋]  [▣ Origine] [▣ Vue globale] │ [▣ OnerBloozer] [▣ benben] [▣ chara] [▣ tom] …  ⟷   [⚙] │ 76
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```

- **Ouverture et fermeture** par l'icône Repères de la barre du haut, qui reste allumée tant que la pellicule est
  ouverte. Échap ou un nouveau tap la ferme.
- **Une carte** fait environ 112×56 : une vignette de la VUE du repère + le nom (13 px). La carte du repère où l'on se
  trouve est en bleu. Un « + » en tête pose un repère sur la vue courante.
- **Taper une carte** lance le vol de caméra (A36/P1, à la Google Earth). **Pendant le vol, la pellicule s'efface en
  fondu** et revient à l'arrivée : le changement de caméra se voit en entier, sur tout l'écran.
- **Gérer** : un appui long sur une carte ouvre le menu Renommer · Mettre à jour avec la vue courante · Dupliquer ·
  Supprimer ; on glisse une carte pour réordonner ; un dossier forme un groupe titré dans la pellicule. Plus aucun
  « ×298896681 » visible : l'échelle passe au survol, en clair (« ×3·10⁸ »).
- **Clavier** : ← et → passent au repère précédent ou suivant quand la pellicule est ouverte.
- **Aucune prose.** « Copier le lien de la vue » rejoint le menu de la carte.
- **Banc** : le canvas reste visible au-dessus de la pellicule (aucun pixel du centre masqué), la pellicule est
  invisible pendant le vol et revient à l'arrivée, on navigue au clavier, et tout est vérifié à 1320×840 et à
  1470×800.

## 6. Ordre retenu

UI-2 Studio (en cours) → T2 panneaux dans l'écran → T1 prose → T3+T5 composants et vocabulaire → **barre du haut
Procreate + pellicule des Repères** → bibliothèque de brosses → popover allégé + carré pipette → gomme → barre
latérale → Calques → Couleurs → Actions (6 onglets) → Galerie plein écran → Ajustements → Sélection/Transformation
→ Guides (écran modal) → Texte → QuickMenu.
