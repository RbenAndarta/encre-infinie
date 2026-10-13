# 7 — Barre du haut Procreate (TB) et pellicule des Repères (TP) (13/10)

Suite du bloc 7 après T3+T5 (`6-plan-t3-t5.md`). Décisions de Reda du 05/10 :
`5-audit-captures-reda-05-10.md` § 4 (barre du haut = celle de Procreate, Repères seule exception) et § 5
(pellicule des Repères en bas, jamais devant le dessin).

## TB livré (13/10) — choix de goût laissés à Reda

Barre du haut : Galerie · Actions · Ajustements · Sélection · Transformation │ Repères ; à droite brosse, gomme,
calques, couleur. Guides → Actions › Toile (interrupteur « Guide de dessin » + « Modifier le guide › ») ; Texte →
Actions › Ajouter (« Ajouter du texte › ») ; Ciseaux et Cutter → barre de Sélection, après « Automatique ». Les
panneaux Guides et Texte pointent la clé d'Actions. Banc neuf `banc:barre-haut` (base 10/38 KO → patch vert).
Effet de bord : la bande d'onglets d'Actions sur deux rangées solde les 20 rouges connus de `banc:panneaux`
(« onglet Aide coupé à droite ») ; la table `CONNUS` est vidée.

Repris par Claude après la garde : sous Ciseaux et Cutter, les booléens (Ajouter / Retirer / Intersecter) sont
grisés et un armement en cours tombe — ils n'ont aucun geste de sélection à composer (cas 6e).

À trancher :

1. **Onglets d'Actions sur deux rangées de trois** (six libellés ne tiennent pas dans 280 px). Autres voies :
   panneau à 320 px, ou icônes avec légende comme Procreate.
2. **Interrupteur « Guide de dessin » allumé sans guide utilisé avant** : allume la grille 2D (défaut Procreate),
   sinon rallume le dernier guide utilisé — y compris celui d'un document précédent.
3. **« Modifier le guide » toujours actif**, même guide éteint (Procreate le grise).
4. **Ciseaux et Cutter en texte** dans la barre de Sélection ; **S reste allumé** sous eux (c'est leur barre).
5. **Plus d'indicateur dans la barre du haut** pour un guide allumé ou un texte en saisie : le canevas et
   l'interrupteur de Toile le disent. À confirmer au ressenti.
6. **« ··· » (Masquer l'interface, ⇧F) laissé au centre de la barre** : chez Procreate ces trois points sont la
   poignée d'iPadOS. Proposition : rangée « Masquer l'interface (⇧F) » dans Actions › Préférences.

Restes (non faits) : « Importer une image… » (Référence) et « Importer un .encre… » ne sont pas passés dans
Ajouter (blocs de réglages liés, trois bancs) ; Échap sous Ciseaux/Cutter ne sort pas de l'outil (préexistant,
`sortieOutilSel` exige le lasso) ; « Ajouter du texte » avec un bloc en saisie pose l'ancien bloc et laisse Actions
ouvert (comme l'ancien bouton T) ; `nVerrouilles()` (O(N)) tourne à chaque `syncSelectionBar` sous la coupe (pas
par frame).
