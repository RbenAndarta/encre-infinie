# Tests manuels différés — vague 4 (à dérouler en fin de vague avec Reda)

> Régime spécial de la vague 4 (décision Reda 2026-07-28) : aucun arrêt de
> tranche pour test manuel. CHAQUE tranche committée ajoute ici sa section de
> tests ressentis. En fin de vague : `gate-etape` global sur cette liste,
> puis merge sur `main` après le « c'est bon ».
>
> Rappel matériel : les tests stylet (pression, tilt) se font avec la Wacom
> de Reda ; les tests tactiles restent dans `docs/tests-tablette.md`.

<!-- Chaque tranche ajoute : ## Tranche N — <nom> ; puis une liste numérotée
     de gestes à faire et de ce qui doit être ressenti/vu. -->

## Tranche 1 — sidebar latérale

1. **Curseur du HAUT (taille), à la main.** Glisser lentement de bas en haut :
   la pastille apparaît à droite du curseur, suit le pouce et annonce
   « 6 px », « 9 px »… Elle DOIT disparaître au lâcher. Tracer aussitôt :
   le trait a la nouvelle épaisseur, sans passer par le popover.
2. **Curseur du BAS (opacité).** Même geste ; la pastille annonce des « % ».
   Enchaîner directement du curseur du haut vers celui du bas sans relâcher
   entre les deux gestes : la pastille du second doit s'allumer normalement
   (c'est le cas qui a piégé le banc).
3. **Bouton du milieu.** Un tap ouvre les réglages de la brosse ; un second
   tap les referme ; le bouton reste allumé tant qu'ils sont ouverts. Ouvrir
   la palette de couleurs pendant qu'ils sont ouverts : ils se referment et
   le bouton s'éteint. **La pipette a déménagé dans ce panneau** (« ⊙ pipette »,
   à côté de « ✑ pression ») — l'armer, vérifier le message, prélever une
   couleur au clic. À dire si le déménagement gêne.
4. **Annuler en rafale.** Poser 30-40 traits, puis MAINTENIR Annuler : ça
   part au bout d'une petite pause et défile à ~13 par seconde. Lâcher :
   ça s'arrête PILE (rien ne continue de disparaître). Maintenir jusqu'au
   bout : le bouton se grise et la rafale s'arrête d'elle-même. Même chose
   sur Rétablir. Juger la CADENCE : trop lente ? trop nerveuse ?
5. **Glisser le doigt HORS du bouton sans le lâcher** pendant la rafale :
   elle doit s'arrêter net à la sortie.
6. **Deux mains (tablette).** Commencer un trait au stylet et, sans le
   lever, poser puis relâcher un doigt sur un curseur de la sidebar : le
   trait doit continuer normalement, sans se couper. Puis l'inverse :
   régler un curseur d'une main pendant qu'on trace de l'autre.
7. **Lasso actif** : les deux curseurs sont volontairement grisés (aucune
   brosse à régler). À confirmer que ce n'est pas surprenant.
8. **Alignement pastille / pouce, à l'œil, AUX DEUX EXTRÊMES** de chaque
   curseur (tout en bas, tout en haut) : la hauteur du pouce natif est une
   constante approchée dans le code (15 px, `POUCE_PX`), pas une mesure. Si
   la pastille est visiblement décalée à un bout, le dire — c'est ce nombre
   qu'il faut corriger, pas la formule.

## Tranche 1bis — le trait ne se coupe plus sur un tap d'interface

Se teste dans le même geste à deux mains que le point 6 ci-dessus. Avant cette
tranche, un tap sur N'IMPORTE QUEL bouton pendant un trait le coupait net.

1. **Un long trait au stylet et, SANS le lever, taper de l'autre main** :
   un bouton de la barre du haut (Brosses, Gomme, Calques), une rangée du
   panneau Calques, un bouton de la barre de sélection. Le trait doit
   continuer et se terminer normalement — aucune coupure, aucun bout perdu.
   C'est le geste ordinaire « je change de calque en pleine hachure ».
2. **Même chose avec la GOMME AU TRAIT** (mode « Trait ») : maintenir la
   gomme sur un trait et taper un bouton de l'autre main — la gomme continue
   et son annulation reste un seul ⌘Z.
3. **Le filet de sécurité doit toujours jouer** : si le stylet quitte la
   tablette au-dessus de l'interface (hors zone de détection) en plein trait,
   le trait doit se terminer proprement et ⌘Z doit rester vivant. Vérifier
   qu'après un tel incident tout répond encore (annuler, redessiner).

## Tranche 1ter — un geste appartient à un pointeur, sur le canvas aussi

1. **Poser un doigt SUR LE CANVAS pendant un trait au stylet** (le geste le
   plus courant sur tablette : la main qui s'appuie). Le trait doit continuer
   sans broncher — ni saut vers le doigt, ni redémarrage, ni bout perdu — et
   le doigt ne doit RIEN dessiner. Avant cette tranche, un trait de 17 points
   tombait à 2, ses huit premiers points jetés.
2. **Gomme au trait** : maintenir la gomme et effacer plusieurs traits d'affilée
   en posant/levant un doigt sur le canvas au milieu. Au lâcher, **un seul ⌘Z
   doit tout rendre** (avant : un des effacements était perdu de l'historique).
3. **Deux doigts = navigation, INCHANGÉ** : commencer à tracer au doigt puis
   poser un second doigt — le pan/pincement doit se comporter exactement comme
   avant (le trait commencé est abandonné, c'est voulu). Vérifier aussi les
   taps 2 doigts (annuler) et 3 doigts (rétablir).
4. **Question ouverte pour Reda** : aujourd'hui c'est « premier posé, premier
   servi ». Si un doigt touche le canvas AVANT que le stylet ne se pose, c'est
   le doigt qui tient le geste et le stylet est ignoré. Procreate donne la
   priorité au stylet. À dire si ça se ressent à l'usage.

## Tranche 2 — raccourcis clavier complets

> Le tableau complet est dans l'app : **touche `?`**. Il fait foi.

1. **Les paliers AU VOL, en dessinant.** Poser un trait, puis marteler `]`
   pendant qu'on continue de dessiner (ou entre deux traits) : le message en
   haut annonce « Taille 7 px », « 8,5 px »… et le curseur du HAUT de la
   sidebar monte en même temps. Le trait EN COURS ne change pas d'épaisseur —
   c'est voulu (il a figé ses réglages au posé) ; le SUIVANT, oui. Puis `[`
   pour redescendre. **Sur clavier français, les crochets sont les touches
   `^` et `$`** (elles portent `[` et `]` sur un clavier US).
   Juger la CADENCE des paliers : trop fin ? trop gros ? Les trois existent :
   `⌘[` (1 %), `[` (5 %), `⇧[` (10 %) — sur certaines brosses aux crans larges
   (technique surtout) les trois donnent le même saut, c'est une limite connue
   de nos curseurs, à dire si ça gêne.
2. **Opacité au clavier** : `⇧⌘[` / `⇧⌘]` — le curseur du BAS bouge, le message
   annonce des « % ». Sur la GOMME et le LASSO, rien ne se passe (leur curseur
   d'opacité est grisé) : à confirmer que ce silence n'est pas surprenant.
3. **Nudge d'une sélection.** Lasso autour d'un trait, puis flèche droite ×5
   rapidement : le trait avance de 5 px à l'écran, la boîte de sélection le
   suit, **l'encre reste visible pendant tout le trajet** (pas de
   clignotement — c'est le piège n°47). Puis **UN SEUL ⌘Z doit tout rendre**.
   Recommencer en marquant une pause d'une seconde entre deux flèches : là,
   il faut DEUX ⌘Z (une salve = un pas). Maintenir la flèche enfoncée : ça
   défile, et ça reste un seul ⌘Z.
4. **Flèche MAINTENUE sur une GROSSE sélection** (lasso large, plusieurs
   dizaines de traits) : l'auto-répétition du clavier tire ~30 fois par seconde
   et c'est le SEUL chemin de cette tranche dont le coût est en O(nombre de
   traits sélectionnés) par événement. Il emprunte exactement le chemin du
   glissement à la main, déjà validé à 120 Hz — donc strictement plus léger que
   ce qui passe déjà — mais ça se juge à la main : dire si ça patine, si le
   déplacement décroche du rythme des touches, ou si l'encre scintille.
5. **Nudge zoomé.** Se rapprocher (zoom ×4-×8) et refaire une flèche : le pas
   doit rester de 1 pixel À L'ÉCRAN, pas 1 pixel du dessin (donc un tout petit
   pas dans le dessin). Maj+flèche = 10 px écran. Dire si le pas paraît juste.
6. **Sans sélection, les flèches ne font RIEN** (et surtout la page ne bouge
   pas). Pendant un trait au stylet non plus.
7. **Changement d'outil pendant un geste.** Commencer un trait et, sans lever,
   appuyer sur `e` : rien ne change d'outil et un message le dit (« Terminez
   le geste… »). C'est NOUVEAU — avant, la touche basculait sous la main.
   À confirmer que c'est bien le comportement voulu (les BOUTONS de la barre
   du haut, eux, basculent toujours pendant un trait : divergence assumée à
   trancher).
8. **L'aide-mémoire.** `?` l'ouvre, `?` le referme ; Échap aussi ; un clic
   n'importe où dehors aussi — et ce clic-là ne doit PAS déposer de trait.
   Lire la liste en entier : est-ce qu'il manque un raccourci ? Est-ce que la
   croix se voit ? Est-ce lisible sur un écran de MacBook Air ?
9. **Rien n'a bougé pour le reste** : `d` (overlay), `k` (verrou d'épaisseur),
   `p/b/t/h/e/s/v`, `1`-`6` (couleurs), `L`, `C`, ⌘Z/⇧⌘Z, taps 2/3 doigts,
   Échap, Suppr, espace+glisser, ⌘C/⌘X sur une sélection.
10. **Le bandeau du bas a maigri** (il renvoie maintenant à `?`) : dire s'il
   manque quelque chose d'utile au quotidien.

## Tranche 2bis / 2ter — les gestes qui restaient accrochés

> Correctifs invisibles à l'œil : ils se voient à ce qui n'arrive PLUS.

1. **Espace + glisser à la souris**, plusieurs fois, en relâchant tantôt sur le
   canvas, tantôt AU-DESSUS d'un panneau. Après chaque lâcher, bouger la souris
   sans rien tenir : la vue ne doit PLUS suivre. (Avant, elle pouvait rester
   accrochée pour le reste de la session.)
2. **Changer d'onglet EN TENANT la barre d'espace**, revenir, cliquer et tracer :
   ça doit DESSINER, pas déplacer la vue. C'est le cas qui ne se répare qu'en
   rechargeant la page, avant.
3. **Carré de couleur du sélecteur** (le grand dégradé) : glisser dedans, sortir
   du carré sans lâcher, lâcher dehors. Revenir bouger la souris au-dessus du
   carré : la couleur ne doit PLUS suivre le curseur. Et le premier point du
   glissement compte désormais dès le POSÉ (avant, il était perdu).
4. **À deux doigts** (tablette) : un doigt tient le carré de couleur, l'autre
   tape ailleurs dans le panneau — le premier garde la main, la couleur ne
   saute pas.

## Tranche 3 — Brush Studio (la coquille)

> C'est une MAISON, pas encore des meubles : les réglages qui existaient déjà y
> ont déménagé, et quatre sections annoncent « à venir » (les tranches 4 à 7 s'y
> installeront). Ce qu'il faut juger ici : est-ce qu'on s'y retrouve, et est-ce
> que le bloc d'essai dit la VÉRITÉ sur le trait.

1. **Ouvrir / fermer.** Le bouton du MILIEU de la sidebar ouvre le Studio (il
   s'allume) ; un second tap le referme. Puis Échap, puis la croix, puis un clic
   n'importe où dehors — les quatre doivent fermer, et **le clic de fermeture ne
   doit pas déposer de trait**. Enfin : ouvrir la bibliothèque de brosses (bouton
   Brosses de la barre du haut) et **re-taper la brosse déjà active** → le Studio
   s'ouvre. Taper une AUTRE brosse la choisit sans ouvrir le Studio.
   ⚠️ **CHANGEMENT À JUGER** : le bouton du milieu ouvrait avant le petit
   popover de réglages ; il ouvre maintenant le Studio. Le popover reste la
   BIBLIOTHÈQUE (choisir sa brosse), sur le bouton Brosses. Dire si cette
   séparation « choisir / éditer » est la bonne, ou si le popover doit
   disparaître au profit du seul Studio.
2. **Le bloc d'essai, à la Wacom.** Tracer dedans avec un DÉPART LENT puis en
   accélérant : le trait doit avoir exactement l'allure de ce qu'on obtient sur
   le canvas — même épaisseur, même réponse à la pression, mêmes bouts effilés.
   **C'est le test le plus important de la tranche** : si l'essai ment, tout le
   Studio ment. Comparer côte à côte : même geste dans le bloc, puis le même sur
   le canvas à zoom 1.

   > **CE QU'IL NE FAUT PAS JUGER SUR LE BLOC** (divergences ASSUMÉES, pas des
   > bugs — le bloc est un canvas 2D séparé, il partage la géométrie du moteur,
   > pas son rendu) :
   > - **le lissé des bords** : le bloc s'appuie sur l'antialiasing du navigateur,
   >   le canvas sur du MSAA. À très fort grossissement d'écran les bords peuvent
   >   différer très légèrement. La FORME, elle, est la même — c'est elle qu'on juge.
   > - **la superposition de DEUX traits d'essai** : dans le bloc ils s'empilent à
   >   plat, sans la profondeur par `order` du moteur. Un surligneur qui en croise
   >   un autre s'assombrira donc autrement que sur le canvas. En revanche, un
   >   trait qui se recouvre LUI-MÊME (boucle, aller-retour) est correct : il ne
   >   s'auto-assombrit pas, comme sur le canvas.
   > - **le zoom** : le bloc est toujours à l'échelle 1. Il ne dit rien du LOD, ni
   >   du verrou d'épaisseur, ni de ce qui se passe à ×40.
   > - **la gomme** : le bloc montre la FORME de la gomme en gris, il ne simule
   >   pas l'effacement (il n'y a rien à découvrir sous un bloc vierge).
3. **Les réglages en DIRECT.** Tracer 2-3 traits dans le bloc, puis glisser
   « Taille » : **les traits déjà tracés changent d'épaisseur sous les yeux**.
   Idem avec « Opacité » et avec « Lissage » (section Stabilisation). Juger la
   fluidité : est-ce que ça suit le doigt, ou est-ce que ça saccade ?
4. **Une seule vérité.** Régler la taille DANS le Studio, le fermer : le curseur
   du haut de la sidebar est déjà à la bonne valeur, et le trait suivant sur le
   canvas a bien cette épaisseur. Inversement : bouger le curseur de la sidebar
   (ou marteler `]`) pendant que le Studio est ouvert — son curseur suit. Rien
   ne doit jamais afficher deux valeurs différentes.
5. **Changer de brosse et d'outil.** Passer du stylo au surligneur : les bornes
   de taille changent (2-12 px → 10-48 px) et **le bloc d'essai se vide** (il
   montre la brosse qu'on édite). Passer à la GOMME : une section « Gomme »
   apparaît dans la liste avec Pixel/Trait, et le bloc annonce « Forme de la
   gomme » — l'essai s'y dessine en gris, c'est sa FORME qu'on regarde (une
   gomme sur un bloc vierge n'effacerait rien de visible). Dire si c'est clair
   ou déroutant.
6. **Les sections « à venir ».** Les ouvrir toutes : Apple Pencil (4.4),
   Dynamique (4.5), Stabilisation (4.6), Effilage (4.7). Chacune explique ce qui
   arrive. Juger les NOMS et l'ORDRE de la liste (c'est la maison qu'on ne
   rebâtira pas), et dire si des sections manquent ou sont de trop.
7. **Lisibilité sur le MacBook Air.** Le panneau fait 880 × 520 px : les trois
   colonnes tiennent-elles ? Le bloc d'essai est-il assez grand pour un vrai
   geste ? Réduire la fenêtre puis l'agrandir, Studio ouvert : le bloc doit se
   re-dimensionner sans se déformer.
8. **Rien ne coûte quand c'est fermé.** Studio fermé, dessiner longuement et
   regarder les fps (touche `d`) : rien ne doit avoir changé par rapport à
   avant la tranche. C'est mesuré au banc (zéro rAF armé), mais le ressenti
   reste le juge.
8bis. **La PIPETTE, qui partage le bouton du milieu.** Elle vit toujours dans
   la bibliothèque (« ⊙ pipette », à côté de « ✑ pression »). L'armer, puis :
   le bouton du milieu porte un **cerclage** — bleu quand le Studio est fermé,
   **blanc** quand il est ouvert (sur le fond bleu du bouton allumé). Vérifier
   qu'on le voit dans les deux cas. Puis Échap : il ferme le Studio **sans**
   désarmer la pipette ; un second Échap la désarme. Enfin, Studio ouvert et
   pipette armée, cliquer sur le canvas : le premier clic **ferme le Studio et
   ne prélève pas** (c'est le filet du clic dehors, comme pour l'aide-mémoire) —
   le second prélève. Dire si ce double clic surprend.
   ⚠️ **Défaut PRÉ-EXISTANT mesuré au passage** (pas dû à cette tranche) : le
   *curseur de pipette* sur le canvas disparaît dès le premier mouvement de
   souris au-dessus du canvas — Pixi réécrit le curseur de sa toile. Les deux
   autres indicateurs (cerclage + bouton allumé) survivent, donc la pipette
   reste repérable et annulable, mais l'indice le plus direct s'éteint. À
   corriger séparément si ça gêne.
9. **Deux mains.** Studio ouvert : tracer dans le bloc d'essai d'une main et
   poser/relâcher un doigt ailleurs dans le panneau de l'autre — l'essai en
   cours ne doit pas être coupé, et le second doigt ne doit pas en commencer un
   deuxième.

## Tranche 4 — Pressure Graph (la courbe de réponse à la pression)

> **C'EST LA TRANCHE DU RESSENTI WACOM.** Tout le reste de la vague se juge à
> l'œil ; celle-ci se juge à la MAIN. Elle n'a d'effet qu'au STYLET : à la
> souris et au doigt la pression est SIMULÉE par la vitesse, et la courbe ne
> mord alors sur rien (c'est aussi le périmètre du réglage chez Procreate, qui
> le range sous « Apple Pencil »). Tests à faire **avec la Wacom branchée**.
>
> Où c'est : Studio de brosse (bouton du MILIEU de la sidebar) → section
> **Apple Pencil**. Deux portées : **Cette brosse** et **Toutes** (la globale).
> Horizontalement la pression appliquée, verticalement l'épaisseur obtenue.

1. **Le trait d'AVANT, d'abord.** Sans rien toucher, tracer trois ou quatre
   traits comme d'habitude au stylet — appui léger puis franc. C'est la
   référence. **Rien ne doit avoir changé** : c'est la promesse n°1 de la
   tranche (tant que la courbe est la diagonale, le trait est identique au
   bit près — prouvé au banc, mais c'est ta main qui tranche).
2. **La courbe « main légère ».** Ouvrir le Studio → Apple Pencil → portée
   **Cette brosse**. Cliquer au milieu du carré, un peu AU-DESSUS de la
   diagonale, et tirer la poignée vers le haut. Refermer (Échap) et tracer :
   il faut désormais **beaucoup moins appuyer** pour obtenir un trait plein.
   Question à trancher : est-ce que ta pression naturelle tombe bien au milieu
   de la course, ou faut-il encore appuyer trop fort par défaut ?
3. **La courbe « pointe dure ».** Tirer la même poignée nettement SOUS la
   diagonale. Tracer : les appuis légers deviennent des cheveux, et il faut
   écraser pour obtenir du gras. C'est la courbe des dégradés fins. Dire si la
   plage utile est trop nerveuse ou trop molle.
4. **Le bloc d'essai en DIRECT.** Rouvrir le Studio, tracer un trait dans le
   bloc à droite (départ lent, appui croissant), puis — sans rien retracer —
   **tirer la poignée de la courbe** : l'encre du bloc doit se re-former sous
   la poignée, en direct, à chaque petit déplacement. C'est le point de
   confort de la tranche : si ça saccade, le dire.
5. **La poignée qu'on jette.** Traîner une poignée du milieu HORS du carré :
   elle passe au ROUGE avant de partir, et disparaît au lâcher. Les deux
   poignées des coins, elles, ne partent jamais (elles ne bougent qu'en
   hauteur — c'est ce qui donne « minimum de pression » et « plafond »).
   Vérifier que c'est compréhensible sans mode d'emploi.
6. **Réinitialiser.** Le bouton en bas rend la diagonale, et le compteur
   annonce « neutre — 2/4 poignées ». Retracer : on doit **retrouver
   exactement le trait du point 1**.
7. **Par brosse ET globale.** Régler une courbe dure sur le STYLO, passer au
   PINCEAU : le pinceau garde SA courbe (probablement neutre). Puis onglet
   **Toutes** et régler la globale : elle s'applique aux deux, et une courbe
   pointillée claire apparaît dans le graphe = le RÉSULTAT des deux mises
   bout à bout. Le choix de fond à valider : chez Procreate la globale est
   dans les Préférences (qu'on n'a pas encore) et vaut 6 poignées, la courbe
   de brosse 4 — ici les deux sont dans le Studio. **Est-ce le bon endroit,
   ou la globale devra-t-elle déménager quand les Préférences existeront ?**
   Et : la composition « globale d'abord, brosse ensuite » est un choix de
   notre part (le manuel Procreate ne dit pas dans quel ordre les siennes se
   composent) — à confirmer au ressenti.
8. **Ça survit au rechargement.** Régler une courbe, recharger la page (⌘R),
   retracer : la courbe est toujours là. C'est un réglage de la MAIN, pas du
   dessin : il ne part pas dans le document, ⌘Z ne le défait pas, et **les
   traits déjà posés ne changent jamais** quand on tourne la courbe (vérifier
   à l'œil : poser un trait gras, changer la courbe → l'ancien trait ne
   bouge pas d'un pixel).
9. **La pression coupée.** Éteindre « Pression → épaisseur » dans la même
   section, puis tracer : la courbe ne fait plus rien (largeur constante).
   C'est voulu — dire si l'interface le fait assez comprendre.
10. **Souris / doigt.** Tracer à la souris avec une courbe dure : **rien ne
    change**, et c'est normal (pression simulée). À juger : faut-il l'écrire
    dans le panneau plus fort, ou étendre la courbe à la pression simulée
    dans une tranche ultérieure ?
