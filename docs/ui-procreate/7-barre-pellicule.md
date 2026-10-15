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

## TP2 livré (13/10) — la gestion des Repères à l'appui long, choix de goût laissés à Reda

⚙ et l'ancien panneau des Repères sont retirés. Appui long sur une carte (500 ms, 8 px ; clic droit, touche Menu
ou Maj+F10 au clavier) : menu au-dessus de la carte — Renommer · Mettre à jour avec la vue · Dupliquer · Copier le
lien · Ranger dans… (dossiers, Hors dossier, Nouveau dossier) · Supprimer (rouge, en deux temps). Après l'appui
long, la carte se glisse dans la bande pour la réordonner ; lâchée sur un titre de dossier, elle y est rangée ;
Échap ou un lâcher hors de la bande annulent. Appui long sur un titre de dossier : Renommer, Supprimer le dossier
(ses repères restent). Lien de la vue → Actions › Partager › Lien ; aide → Actions › Aide › Repères. Le tap court
reste le vol ; un appui long ne vole jamais. Banc neuf `banc:pellicule-gestion` (base 101 KO → patch 114/0/10,
aussi `?legacy=1`).

Repris après la garde (Sonnet, aucun bloquant chemin chaud) : clic tardif de Safari après l'appui long (fenêtre
horodatée de 400 ms au lieu d'un `setTimeout(0)`) ; repère rangé dans un dossier disparu refusé ; un menu
invisible en plein écran n'avale plus Échap ; un tap sur une autre carte menu ouvert ne fait que fermer le menu
(convention Procreate) ; Espace après un clic sur « + » redevient le pan (défaut de TP1, cas 3i rétabli) ;
couverture du glisser des listes (`rowdrag.ts`) rejouée sur 30 calques dans `banc:drag-rangees` § 15.

À trancher :

1. **Supprimer en deux temps** dans le menu (« Confirmer la suppression », désarmé seul après 4 s) : l'historique
   (⌘Z) ne couvre pas les repères. Procreate demande une confirmation, lui aussi.
2. **Renommer dans le menu**, pas sur la carte ; un tap dehors valide.
3. **Prédéfinis (🐣 🏠 🌍) sans menu** : l'appui long y est avalé, sans vol.
4. **Nouveau dossier** naît avec le repère qui le demande (« Dossier N », premier numéro libre) ; un dossier vide
   n'existe plus dans l'interface ; ranger ailleurs le dernier membre dissout le dossier sans le dire.
5. **Fantôme du glisser** sans effet de soulèvement (opacité 0,9 + ombre), carte d'origine à 35 % ; la bande défile
   seule près des bords, mais seulement quand la pointe bouge.
6. **Tolérance de 8 px** avant l'appui long : un tap au doigt qui glisse de 9-10 px est perdu (à sentir sur iPad).

Constat neuf (préexistant, **corrigé le 15/10**, voir « C1 livré » en fin de document) : **C1 — calques**, un calque glissé vers le bas et lâché dans la moitié
haute d'une rangée atterrit un cran sous l'espace de dépôt affiché (`onMoveTo` ignore la moitié) ; rouge connu de
`banc:drag-rangees` § 15, tranche à part. Non testés : iPad/Safari (pas de `contextmenu` à l'appui long, le
minuteur prend le relais), stylet Wacom ; le `touchmove` non passif de la bande au défilement au doigt.

## C1 livré (15/10) — le calque lâché se pose dans l'espace affiché, choix de goût à confirmer par Reda

Le lâcher ne savait pas de quel côté de la rangée l'espace s'ouvrait. Quatre défauts mesurés sur la base : C1 (en
descendant, moitié haute, un cran sous l'espace), son jumeau (en montant, moitié basse, un cran au-dessus), le groupe
REPLIÉ qui avalait un calque lâché sous son entête, et le calque lâché à côté de sa propre place qui bougeait d'un cran.

- **Bords d'un groupe** : un calque déposé au bord d'un bloc en SORT, comme avant. L'espace ne s'ouvre donc jamais entre
  l'entête et le premier membre : il saute au-dessus de l'entête. Pour entrer en tête d'un groupe, passer entre deux
  membres puis remonter. Procreate laisse entrer sous l'entête : tranche à part si Reda le veut.
- **Dépôt sans effet** : l'espace se montre juste au-dessus du calque tenu (jamais sous lui, même dans sa moitié basse).
- **Un lot (⌘clic)** n'entre jamais au milieu d'un groupe étranger : l'espace se montre au bord où il atterrira.

Défaut voisin trouvé, non corrigé : le glisser des PALETTES (onglet Palettes de Couleurs) a la même cause (dépôt à
l'index de la rangée la plus proche, sans le côté). Non testé : lot mixte au bord d'un groupe, bloc glissé dans un autre
groupe déplié, ⌘Z pendant le geste, iPad/Wacom.

## Barre étroite livrée (15/10) — la barre du haut à petite largeur, choix de goût à confirmer par Reda

Constat mesuré : le défaut commençait dès 775 px (iPad mini portrait 744 compris), pas à 480 — le « ••• » centré chevauchait des boutons, puis des boutons sortaient de la fenêtre.

- **Trois paliers décidés par MESURE** (pas par seuils fixes : la taille du texte et le miroir gaucher les déplacent) : **pleine** (≈ 820 px et plus à 100 %) rien ne change ; **en ligne** (≈ 650-820) le « ••• » quitte le centre et se range entre les deux groupes ; **repliée** (téléphones, et 600 px) : il reste Galerie, **« Modifier »** et Brosse · Gomme · Calques · Couleur — peindre reste à un tap.
- **« Modifier »** (glyphe à deux curseurs au trait, infobulle « Modifier ») ouvre une **sous-barre** de 44 px dessous : Actions, Ajustements, Sélection, Transformation, Repères, « ••• » — les boutons sont DÉPLACÉS (mêmes comportements, panneaux ancrés dessous). Apparence inspirée de Procreate Pocket **de mémoire, sans capture** : à confirmer.
- **Pastille bleue** sur « Modifier » quand un bouton replié est actif et la sous-barre fermée (sélection armée, ajustement en cours, panneau ouvert) — jamais d'état caché sans indicateur.
- Sous-barre ouverte : la barre latérale descend dessous (et ses curseurs raccourcissent sur un écran court) ; ouvrir Brosses, Couleur ou Calques la referme ; un Échap la ferme seulement si rien d'autre ne le prend (sélection d'abord), et ne ferme pas en même temps le compagnon Couleurs détaché.
- Un panneau ancré sur un bouton qui change de place au changement de palier se ferme (pas de panneau orphelin) ; un ajustement en cours continue.

Défauts d'avant cette tranche, notés, non traités : à 320 × 568, sous-barre fermée, le haut de la barre latérale passe sous la barre du haut (~17 px du curseur de Taille cachés) ; la barre d'Ajustement (≥ 380 px) déborde d'un écran de 320. Non testé : iPad/Safari réels, tactile, GPU de l'Air.

## Petit écran livré (15/10) — barre latérale, carte d'Ajustement et voie haute sur téléphone

- **Barre latérale** : elle se pose sous la barre du haut (et sous la sous-barre ouverte) ; si l'écran est court, ses deux curseurs raccourcissent (jusqu'à 64 px) ; en paysage téléphone elle défile jusqu'à son dernier bouton — un glisser SUR un curseur règle toujours la valeur, il ne fait pas défiler. Quand elle tient centrée (iPad, bureau), elle garde sa place d'origine au pixel.
- **Carte d'Ajustement** : bornée à la largeur de l'écran (ses rangées de boutons passent à la ligne) et défilante si elle est trop haute ; posée sous la sous-barre.
- **Toast et bandeaux du haut** : sous la sous-barre quand elle est ouverte, à 52 px sinon ; le toast sous une carte haute ne sort plus de l'écran (il peut chevaucher le bas de la carte le temps de s'afficher).

Relevés, non traités (autre sujet) : la barre de sélection est limitée à la moitié de la largeur (160 × 272 sur 320, la moitié de la hauteur de l'écran) ; la pellicule des Repères couvre annuler/rétablir en bas de la barre latérale à 320 × 568 ; `#qs-indic` et `#vue-hud` posés sur la barre du haut ; banc:effets-zoom porte 22 attendus de texte périmés (base = patch).
