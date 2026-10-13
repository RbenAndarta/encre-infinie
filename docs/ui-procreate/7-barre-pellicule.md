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

## TP1 livré (13/10) — la pellicule des Repères, choix de goût laissés à Reda

L'icône Repères ouvre une bande de 76 px collée en bas, pleine largeur, qui ne couvre jamais le dessin : « + » à
gauche, les trois prédéfinis (🐣 🏠 🌍) puis un filet, une carte par repère (vignette + nom à 13), les dossiers en
groupes titrés repliables, ⚙ à droite. Taper une carte lance le vol existant ; la bande (et la gestion ouverte)
s'efface pendant le vol et revient à l'arrivée ; la carte du repère où l'on est passe en bleu, un pan l'éteint.
← / → passent au repère voisin (sans sélection ; en vol, la base est la destination). ⚙ ouvre l'ancienne gestion,
posée au-dessus de la bande, inchangée jusqu'à TP2. L'échelle ne se lit plus qu'au survol de la carte. Échap
ferme tout. Suivi de la vue par minuteur ≤ 10 Hz hors frame ; ticker = une lecture de booléen pellicule fermée.
Banc neuf `banc:pellicule` (base 4/78 KO → patch 82/0/14, aussi `?legacy=1`).

Repris après la garde (Sonnet, aucun bloquant chemin chaud) : → → rapide pendant un vol visait deux fois le même
voisin (E5) ; un « + » en plein vol posait la vignette de la vue EN VOL pour la pose visée (E6, la carte reste
en aplat) ; banc renforcé (vignette décodée non uniforme, caméra et renderer identiques au bit après « + »,
mutations bornées pendant un pan continu, contre-preuve d'état ⊘7).

À trancher :

1. **Bande pleine largeur, matériau de barre, sans ombre**, qui passe sous la barre de Sélection ; quand celle-ci
   est ouverte, elle masque les cartes centrales.
2. **Prédéfinis en tête de bande** (🐣 Origine · 🏠 Session · 🌍 Vue globale) en aplat avec emoji.
3. **Carte bleue** = liseré accent 2 px + bandeau du nom en bleu ; fondu de 0,2 s.
4. **← / → ne parcourent que les repères** (pas les prédéfinis), sans boucler.
5. **La pellicule reste ouverte** pendant le dessin, les autres panneaux et le changement d'outil ; seuls les
   panneaux pleins (Galerie, Studio, Aide, rejeu) la ferment.
6. **Vignettes en mémoire seulement** : les repères des sessions précédentes restent en aplat (signet) jusqu'à
   un ⌖ ; les persister = changement de format (TP2 ou plus tard).

Risques à guetter au geste : le **premier « + »** de la session (capture synchrone ; 18 ms en headless GPU,
300-400 ms en rendu logiciel, non mesuré sur l'Air) ; le flou `backdrop-filter` de la bande pendant un pan.
Restes pour TP2 : appui long sur une carte (Renommer · Mettre à jour avec la vue · Dupliquer · Supprimer · Copier
le lien), glisser pour réordonner, création de dossier, puis retrait de ⚙ ; pas de défilement au glisser de
souris ; pas de miroir gaucher ; un repère ancien composé à la racine au-delà de 2³² ne s'allume pas à l'arrivée.
