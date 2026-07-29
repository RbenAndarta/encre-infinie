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

## DOSSIER DE GATE (2026-07-29) — la vague est complète, à toi

**16 tranches sur 16 committées** sur `vague4-sensation` (159 commits de
branche), 19 passes de garde adverse, tous les constats fermés, `main`
intact. 8 bugs PRÉ-EXISTANTS trouvés et fermés en route (traits tronqués
par un tap d'UI, pan/picker/espace collants, curseur pipette mort, O(n²)
du bloc d'essai, saut de pan 3→2 doigts…).

### Ordre de passage conseillé

0. **LE NEUTRE D'ABORD** : sans rien régler de neuf, dessine 2 minutes.
   Le trait d'hier, le zoom de l'étape 2, l'undo, les calques — RIEN ne
   doit avoir bougé. C'est la promesse bit-identique de toute la vague ;
   si quelque chose te chiffonne ici, tout s'arrête là.
1. Puis les sections dans l'ordre du fichier (tranche 1 → 16). Compte
   ~1h-1h30 pour tout dérouler ; chaque section est autonome, tu peux
   étaler sur plusieurs sessions.

### Les ARBITRAGES accumulés (dire oui/non/plus tard suffit)

Choix faits en autonomie qui attendent ta validation, chacun détaillé
dans sa section de tests :
1. **Pipette** déménagée dans le popover + curseur dédié (T1/T3) ;
2. **⇧ = palier 10 % de taille** (handbook) — l'opacité est sur ⇧⌘ (T2) ;
3. Raccourcis d'outils REFUSÉS pendant un geste, boutons non (T2) ;
4. Le popover-bibliothèque garde ses curseurs (2 endroits pour régler) (T3) ;
5. Courbe globale logée au Studio en attendant les Préférences (T4) ;
6. Dynamics : calibrage vitesse/τ, et l'effet 3× plus marqué sur Pinceau
   que Gomme — normaliser l'amplitude par brosse ? (T5) ;
7. **La Stabilisation-moyenne mérite-t-elle d'exister ?** (79 px de
   retard, casse QuickShape — le Filtre fait le travail sans rien) (T6) ;
8. **6bis — StreamLine `last:true`** : la pointe est retardée de ~3-14 px
   depuis l'étape 1 ; corriger change la géométrie de TOUS les traits ;
9. Effilage : plage ×3, « Pointe » utile ?, Touch Taper (T7) ;
10. Forme d'embout sur les brosses non-surligneur : utile ? et les
    réglages T4-T7 sur la GOMME : parité ou encombrement ? (T8) ;
11. **Le chantier « alpha par sommet + compositing ordonné »** : CINQ murs
    de la vague ont la même racine (vitesse→opacité, opacité d'effilage,
    gomme partielle, tilt→opacité, AlphaFilter global) — un seul chantier
    les lèverait tous. À planifier un jour ? (T5/T7/T8/T13) ;
12. Mémoire de brosse : « retaper = oublier » sans ⌘Z ; Reset dans la
    bibliothèque ; faut-il nommer les emplacements ? (T9) ;
13. QuickMenu : seuil 250 ms, position fixe au centre, bouton de barre
    pour la souris ? (T10) ;
14. Inertie : τ=320 ms — trop mou / trop vif / juste ? trackpad laissé au
    momentum macOS ? (T11) ;
15. Fit : zoom ×60 sur un dessin minuscule — plafonner ? persistance du
    verrou d'épaisseur ? la sidebar a grandi de 40 px (T12a) ;
16. **12b — rotation du canvas VERSÉE EN VAGUE 6** (chantier moteur,
    injugeable sans tactile, EP ne l'a pas) — valider le report ;
17. Tilt : ta Wacom remonte-t-elle un angle ? (le Studio l'affiche) ;
    plafond ×3 / seuil 45° (T13) ;
18. Prédiction : défaut OFF — l'allumer d'usine ? la correction de fin de
    trait (~30 px au lâcher en pleine vitesse) gêne-t-elle ? (T14) ;
19. **14bis — le `pointerup` n'est jamais ingéré** (le trait s'arrête au
    dernier move) : corriger déplacerait la fin de tous les traits ;
20. Scrub 3 doigts : **injugeable sur ton Mac** — accepter sur la foi du
    banc ou réserver jusqu'au test tablette ? **Ruler Snap versé en
    vague 6** (même sous-système que le Snapping Procreate) — valider ;
21. Zoom : le clamp ±120 rend le pincement-molette rapide plus MOU
    qu'EP — le retirer ? (chiffres prêts, correctif d'une ligne) (T16).

### Réserves dites franchement

- Tous les fps ont été mesurés sous SwiftShader (rasterisation
  logicielle) : le 60/120 réel, c'est ta machine qui le dira.
- Le tactile (scrub, tap 4 doigts, pincements fins) est hors banc —
  `docs/tests-tablette.md` les regroupe pour le jour tablette.
- Les leçons 75+ de la vague (l'identité échantillonnée, le champ témoin,
  les 4 frères…) restent à verser au registre — prévu post-gate.

**Rien ne part sur `main` sans ton « c'est bon » global.**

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

## Tranche 5 — Dynamique (la vitesse du geste change l'épaisseur)

> Studio de brosse → section **Dynamique**. UN curseur, de −100 % à +100 %,
> neutre au milieu. Contrairement à la courbe de pression, **celle-ci marche
> AUSSI à la souris et au doigt** : la vitesse existe sans stylet. C'est donc la
> tranche à tester des deux façons.
>
> Sens du réglage (c'est la parité Procreate, et elle surprend au début) : le
> SIGNE ne dit pas « plus fin / plus épais », il dit **quel bout de la plage de
> vitesse s'affine**. À droite, les gestes RAPIDES s'affinent. À gauche, ce sont
> les LENTS. Le milieu ne fait rien du tout.

1. **Le trait d'AVANT, d'abord.** Sans rien toucher, tracer quelques traits
   habituels, vite et lentement. C'est la référence : **rien ne doit avoir
   changé** (mesuré bit-identique au banc, mais c'est ta main qui tranche).
2. **+100 % — le tracé « enlevé ».** Curseur à fond à DROITE, puis tracer un
   geste qui part doucement et s'emballe : le début doit être plein, la fin
   déliée. C'est le geste de calligraphie / de hachure rapide. **La question
   qui compte : est-ce que ça arrive au bon MOMENT ?** Si le trait s'affine
   trop tôt (dès qu'on bouge un peu) ou trop tard (seulement sur un geste
   violent), c'est la vitesse de référence qu'il faut corriger — dis lequel
   des deux, c'est un seul nombre dans le code.
   **De COMBIEN ça s'affine, en px, à fond de curseur** (calculé, pas estimé —
   le bout fin rapporté à la pleine largeur de la MÊME brosse) :

   | brosse | plein | bout fin | reste |
   |---|---|---|---|
   | Pinceau (12 px) | 10,8 px | 1,97 px | 18 % |
   | Stylo (6 px) | 4,8 px | 1,49 px | 31 % |
   | Technique (5 px) | 3,75 px | 1,45 px | 39 % |
   | Surligneur (22 px) | 15,95 px | 6,84 px | 43 % |
   | Gomme (14 px) | 9,1 px | 5,24 px | 58 % |

   **À juger, et c'est le point de fond** : à réglage ÉGAL l'effet est trois
   fois plus marqué sur le Pinceau que sur la Gomme, parce que chaque brosse a
   sa propre plage de largeur (son `thinning`) et que le curseur ne fait que la
   parcourir. Est-ce que ça se ressent comme incohérent d'une brosse à l'autre ?
   Si oui, il faudra normaliser l'amplitude par brosse — c'est un choix de
   produit, pas un bug. Le trait ne peut jamais disparaître (le rayon plancher
   vaut 1,2 px même au bout le plus fin).
3. **−100 % — l'inverse.** Curseur à fond à GAUCHE : les gestes lents
   deviennent fins, les gestes lancés restent pleins. Tracer une spirale qui
   ralentit : elle doit s'affiner en ralentissant. À juger : est-ce que ce sens
   sert à quelque chose pour toi, ou seul le premier a du sens ?
4. **Les valeurs intermédiaires.** ±25 %, ±50 % : la progression doit être
   régulière, sans palier ni saut. Un réglage qu'on ne sent qu'à fond serait
   raté.
5. **Le tremblement.** Tracer TRÈS lentement, en tremblant volontairement : le
   trait ne doit pas se mettre à palpiter. La vitesse est lissée sur quelques
   dizaines de millisecondes exprès ; si ça palpite quand même, dire à quel
   régime — c'est cette constante-là qu'il faudra allonger.
6. **Le départ.** Chaque trait démarre du côté « lent » du réglage (la pointe
   est à l'arrêt au posé) : à +100 % il commence PLEIN, à −100 % il commence
   FIN. Poser et repartir plusieurs fois : est-ce que ce départ est naturel, ou
   faut-il une amorce ?
7. **À la SOURIS et au DOIGT.** Le même réglage, tracé à la souris : il doit
   agir pareil. C'est nouveau — la courbe de pression, elle, ne mord qu'au
   stylet. Vérifier surtout que le trait à la souris ne s'est pas mis à
   « respirer » bizarrement (avant cette tranche, la souris avait déjà une
   simulation de pression par la vitesse, non réglable ; le curseur la remplace
   dès qu'il n'est plus au neutre). **Si le trait souris te semble MOINS bon
   qu'avant à réglage neutre, c'est un bug — dis-le.**
8. **Avec la pression COUPÉE.** Éteindre « Pression → épaisseur » (section
   Apple Pencil) et remettre la dynamique à +100 % : le trait doit continuer de
   varier, mais **avec la vitesse seule**. C'est voulu. Sur le Stylo technique
   (qui n'a jamais de pression), même test — à dire si une largeur variable y
   est déplacée pour un outil « technique ».
9. **Par brosse.** Régler le Pinceau à +100 %, passer au Stylo : le Stylo garde
   SON réglage. Et le bloc d'essai se vide en changeant d'outil, comme avant.
10. **Le bloc d'essai en DIRECT.** Tracer un trait qui accélère dans le bloc,
    puis — sans retracer — tirer le curseur de dynamique : l'encre doit se
    re-former sous le curseur, dans les deux sens. Remettre à 0 : on doit
    retrouver **exactement** l'image de départ.
11. **Ça survit au rechargement**, et **les traits déjà posés ne bougent
    jamais** : poser un trait, changer le réglage, vérifier à l'œil que
    l'ancien n'a pas bougé d'un pixel.
12. **Vitesse → OPACITÉ : absente, et c'est écrit dans le panneau.** Procreate
    l'a ; notre moteur rend un trait comme UN ruban à opacité unique, pas comme
    une file de tampons, et faire varier l'opacité le long du ruban rouvrirait
    les coutures de recouvrement des leçons 40-42. À arbitrer : est-ce un
    manque ressenti ? Si oui, c'est un chantier (opacité par sommet + reprise du
    compositing), pas un curseur.

## Tranche 6 — Stabilisation (calmer la main)

> Studio → section **Stabilisation**. QUATRE curseurs, dont un que tu connais
> déjà. Ils ne font pas la même chose, et c'est tout l'enjeu du test :
>
> - **Lissage** (StreamLine, existant) — tire la ligne vers la moyenne. Agit au
>   RENDU. Chaque brosse a déjà sa valeur (Stylo 30 %, Pinceau 40 %…).
> - **Filtre de mouvement** (nouveau) — écrête les tremblements PERPENDICULAIRES
>   au geste, sans moyenner. **Ne retarde pas la pointe** (mesuré : 0 px).
> - **Expression** (nouveau) — rend de la main au trait filtré. Sans effet si le
>   filtre est à zéro (son curseur est alors grisé).
> - **Stabilisation** (nouveau) — moyenne glissante qui s'élargit avec la
>   vitesse. **Retarde franchement** (jusqu'à ~79 px mesurés à fond, à 2 px/ms).
>
> La ligne « Retard ajouté » du panneau annonce le prix en pixels avant que tu
> ne le paies. Les valeurs par défaut sont TOUTES à zéro pour les deux nouveaux :
> sans y toucher, rien n'a changé.

1. **Le trait d'AVANT.** Sans rien toucher : tracer normalement, vite et
   lentement, au stylet et à la souris. **Rien ne doit avoir changé** (prouvé
   bit-identique au banc sur quatre gestes, dont un tremblé).
2. **Filtre de mouvement, à 25 %.** Puis tracer une ligne lente en tremblant
   volontairement : le tremblement doit disparaître, et **la pointe doit rester
   collée au stylet**. C'est LE point de cette tranche — si tu sens la moindre
   traîne, c'est un défaut, pas un compromis. Monter à 50 %, 100 % : le trait se
   calme davantage sans jamais traîner.
3. **Le filtre mange-t-il les vrais petits gestes ?** À 100 %, écrire un mot en
   cursive, petit. Les boucles doivent survivre. Si elles s'aplatissent, c'est le
   rayon d'écrêtage (8 px) qu'il faut baisser — un seul nombre.
4. **Expression.** Filtre à 100 %, puis monter Expression : le tremblement doit
   revenir progressivement, et à 100 % on doit retrouver EXACTEMENT le trait non
   filtré. À juger : est-ce que ce réglage sert, ou est-ce juste « le filtre à
   l'envers » ? (Chez Procreate il est censé perdre en efficacité quand le
   filtre monte ; chez nous non — divergence assumée, faute de formule dans le
   manuel.)
   ⚠️ **Effet de bord à connaître** : la stabilisation dimensionne sa fenêtre
   sur la vitesse APRÈS Expression. Le gain de retard qu'elle tire du filtrage
   (mesuré : 19,9 ms → 5,9 ms sur un tracé lent tremblé) vaut donc PLEINEMENT à
   Expression 0 et décroît continûment jusqu'à ZÉRO à Expression 100 %. C'est
   cohérent — l'Expression rend la main au trait, sa nervosité comprise — mais
   ça veut dire que « filtre à fond + expression à fond » retarde autant que
   « pas de filtre du tout ». À dire si c'est déroutant.
5. **Stabilisation (la moyenne).** À 50 % : tracer un cercle vite. Il doit
   devenir plus rond, et **tu dois sentir la traîne**. À 100 % : la traîne est
   forte (~79 px à vitesse soutenue). Question : est-ce que ce réglage a un
   usage pour toi, ou le filtre suffit-il ? S'il ne sert à rien, on le retire —
   c'est le genre de réponse qui simplifie le produit.
6. **Le rapport vitesse/lissage.** La stabilisation lisse PLUS quand tu vas
   vite (c'est la spec Procreate). Tracer lentement puis vite au même réglage :
   le comportement doit changer. À dire si c'est naturel ou déroutant.
7. **QuickShape — et là il y a un VRAI accroc, mesuré.** Tracer une ligne puis
   MAINTENIR : la forme parfaite se déclenche dans tous les cas. Mais tracer un
   CERCLE puis maintenir :
   - au neutre → cristallisé (65 points) ✓
   - **Filtre de mouvement à 100 % → cristallisé** ✓ (le filtre est inoffensif)
   - **Stabilisation à 100 % → PAS cristallisé** ✗ (41 points, le cercle reste
     à main levée)
   La moyenne glissante retarde tellement la pointe que la boucle ne se referme
   plus assez près de son départ pour être reconnue. **À juger** : est-ce
   acceptable (« à ce réglage, on ne fait pas de QuickShape ») ou est-ce que ça
   condamne le réglage ? C'est un argument de plus pour la question du point 5.
8. **L'arrondi des angles, le prix du filtre.** Tracer une ÉQUERRE (un trait
   horizontal puis un trait vertical, d'un coup) avec le Filtre à 100 % : le
   coin s'arrondit de **8 px** (mesuré ; 0 au neutre). C'est exactement le rayon
   d'écrêtage, et c'est structurel : le filtre ne retarde rien le long du
   mouvement, mais dans un virage la trajectoire sort latéralement de la zone
   morte et se fait rogner. Dire si 8 px d'arrondi te gêne sur un angle voulu —
   si oui, c'est le rayon qu'il faut baisser.
9. **Le début du trait.** Poser et repartir : le trait démarre TOUJOURS
   exactement au point de contact, quels que soient les réglages (c'est le « Tip
   Attachment » de Procreate, câblé en dur chez nous). Vérifier en visant un
   détail précis à fort zoom.
10. **Par brosse, et persistant.** Régler le Pinceau, passer au Stylo : chacun
   garde le sien. Recharger la page : c'est toujours là.
11. **Au zoom.** Les deux nouveaux réglages travaillent en pixels d'ÉCRAN :
    zoomer ×4 et retracer le même geste doit donner le même calme (prouvé au
    banc : empreinte identique). Vérifier surtout qu'un dézoom fort ne rend pas
    le filtre absurde.
12. **⚠️ DÉFAUT PRÉ-EXISTANT que cette tranche a mis au jour, à juger toi
    aussi.** Le **Lissage** (StreamLine, déjà là avant) retarde la pointe, et
    nous n'utilisons pas l'option de perfect-freehand qui épinglerait le dernier
    point sous le stylet (`last: true`). Calculé : ~2,7 px de retard au réglage
    du Stylo (30 %), ~14 px au maximum (75 %), à 2 px/ms. **Ce n'est PAS un
    effet de cette tranche** — c'est ainsi depuis l'étape 1. Tracer vite avec le
    Lissage à fond et dire si cette traîne-là te gêne : si oui, c'est une
    tranche à part (elle change la géométrie de TOUS les traits, donc elle ne
    peut pas se glisser ici).

## Tranche 7 — Effilage réglable (les fuseaux d'extrémité)

> Studio → section **Effilage**. Les fuseaux existaient déjà mais étaient
> **figés par brosse dans le code** : ils deviennent réglables. Quatre
> contrôles : longueur de début, longueur de fin, un bouton **Lier**, et
> **Pointe** (ce qui reste d'épaisseur tout au bout).
>
> Les longueurs sont en **multiples de la taille de brosse**, pas en pixels :
> une grosse brosse garde ainsi un fuseau proportionné. La ligne « Longueurs
> obtenues » donne le résultat en px.
>
> **La propriété qui compte, et elle est mesurée** : ces réglages sont FIGÉS
> DANS LE TRAIT au moment où tu le poses. Les changer ne retouche jamais un
> trait déjà là — pas même quand un zoom le fait recalculer.

1. **Le trait d'AVANT.** Sans rien toucher, tracer au stylet et à la souris :
   **rien ne doit avoir changé** (les valeurs par défaut sont exactement les
   constantes historiques de chaque brosse ; A/B au pixel près au banc).
2. **Fuseau long.** Pousser les deux longueurs à ×3 et tracer un trait franc :
   il doit naître et mourir en pointe sur une bien plus grande distance. Puis
   les mettre à 0 : le trait devient franc des deux bouts, comme un feutre.
   **À juger : la plage 0 → ×3 est-elle la bonne ?** Si tout se joue dans le
   premier tiers du curseur, c'est le maximum qu'il faut baisser.
3. **Début ≠ fin.** Un fuseau de début court et une fin longue (le geste de
   calligraphie qui attaque net et s'échappe). Puis **Lier** : les deux
   s'égalisent et bougent ensemble. Re-cliquer pour délier.
4. **Pointe.** Fuseaux longs, puis monter Pointe : le trait cesse de naître
   d'un cheveu et démarre déjà épais, tout en gardant son effilement. Mesuré :
   à Pointe 0 les bouts font 6 et 2 px de haut, à Pointe 90 % ils font 8 et 8.
   À juger : est-ce que ce réglage sert, ou est-ce que « fuseau long + pointe
   épaisse » revient à « pas de fuseau » ?
5. **⭐ LE TEST QUI COMPTE — un trait posé ne bouge JAMAIS.** Poser un trait
   bien visible. **Sans l'effacer**, aller changer les fuseaux à fond. Le trait
   ne doit pas broncher. Puis **zoomer fort et revenir** (ça force le moteur à
   le recalculer entièrement) : toujours pas un pixel de différence. C'est
   vérifié au banc (géométrie tessellée identique au bit), mais c'est le genre
   d'invariant qui se re-vérifie à l'œil — si tu vois un trait ancien changer
   d'épaisseur, c'est grave, dis-le tout de suite.
6. **Sur un trait COURT.** Fuseaux à ×3 puis un tout petit trait : le moteur
   borne les fuseaux à 40 % de la longueur du tracé pour ne jamais l'avaler.
   Vérifier qu'un point posé rapidement reste visible.
7. **Sur la GOMME.** Elle a maintenant ses propres fuseaux (0 par défaut,
   comme avant). Les monter : la gomme s'effile aux bouts. À juger — est-ce
   utile, ou est-ce que la gomme doit rester franche ?
8. **Par brosse, et persistant.** Régler le Stylo, passer au Pinceau : il garde
   les siens. Recharger la page : les réglages sont toujours là. ⚠️ Les AUTRES
   réglages de brosse (taille, opacité, lissage) ne sont toujours PAS persistés
   — c'est un manque connu et plus large, pas un oubli de cette tranche.
9. **Bloc d'essai.** Tracer dans le bloc, puis tirer les curseurs de fuseau :
   l'essai se re-forme en direct.
10. **QuickShape.** Tracer une ligne puis maintenir, fuseaux à fond : la forme
    parfaite doit se déclencher et porter les mêmes fuseaux.
11. **Ce qui MANQUE par rapport à Procreate, et pourquoi.** Chez eux le Taper a
    aussi une **opacité** (fondu de transparence aux bouts) : impossible chez
    nous, même raison qu'aux tranches 5 et 6 — notre trait est un ruban à
    opacité unique. Et un **Touch Taper** séparé (valeurs différentes au doigt).
    Je ne l'ai pas fait : notre fuseau s'applique déjà pareil quel que soit le
    pointeur, et doubler les réglages pour un cas non testé serait prématuré.
    **À arbitrer** : veux-tu des fuseaux différents au doigt/souris ?

## Tranche 8 — Gomme pro (petite tranche, et c'est voulu)

> Cette tranche est COURTE parce que la source ne laissait que deux manques, et
> que l'un des deux est **impossible en l'état du moteur**. Rien n'a été ajouté
> pour faire nombre.
>
> Ce qui a été vérifié plutôt que supposé : **la gomme héritait déjà de tout le
> reste de la vague** — courbe de pression (T4), dynamique de vitesse (T5),
> filtre/stabilisation (T6), fuseaux et pointe (T7). Tous ses curseurs sont
> vivants dans le Studio. Le seul réglage grisé est l'opacité.

1. **La FORME d'embout, sur la gomme.** Studio → section **Forme** : deux
   boutons, Rond et Rectangulaire. Passer la gomme en rectangulaire et effacer
   en travers d'un aplat : les bords de la trace doivent être coupés DROIT au
   lieu d'être arrondis. C'est le seul manque de parité que la source nommait
   et qui était livrable — le moteur savait déjà le faire (c'est l'embout du
   surligneur), il n'était simplement pas choisissable.
2. **La forme sur les BROSSES aussi.** Le même réglage marche pour le Stylo, le
   Pinceau et le Technique (le Surligneur est rectangulaire depuis toujours,
   c'est son défaut). Mettre le Stylo en rectangulaire : les extrémités et les
   virages deviennent francs. À juger — est-ce que ça donne des brosses
   utilisables, ou est-ce que ça n'a de sens que pour le surligneur ?
3. **Chaque outil garde sa forme**, et elle survit au rechargement (elle voyage
   avec les réglages d'effilage).
4. **Tout le reste de la gomme, à re-sentir maintenant qu'on le sait offert** :
   sa courbe de pression, sa dynamique de vitesse, son filtre de mouvement, ses
   fuseaux. Ce sont les mêmes sections que pour une brosse. **La question à
   trancher** : est-ce que ces réglages ont du SENS sur une gomme, ou est-ce
   qu'ils encombrent ? Une gomme qui s'effile ou qui maigrit quand on va vite,
   est-ce utile ou déroutant ?
5. **⛔ L'OPACITÉ DE GOMME N'EXISTE PAS, et n'existera pas sans un chantier.**
   Son curseur est grisé, et la section Gomme explique pourquoi en clair. La
   raison, chiffrée : notre effacement est un **test de profondeur** — une
   comparaison qui passe ou qui rejette, sans demi-mesure. Un gommage partiel
   devrait MÉLANGER, donc s'appliquer après l'encre qu'il ronge et avant celle
   qu'il épargne : **une passe de rendu par trait de gomme ET PAR CALQUE**, au lieu
   d'une seule bande pour tous. **Dérivé** — et pas mesuré, puisque la
   fonctionnalité n'existe pas : sur un cas construit de 6 coups de gomme
   entrelacés avec de l'encre, les 6 sont « coupants » (de l'encre avant ET
   après leur ordre), donc **7 passes seraient requises au lieu d'une**. Sur un calque vraiment travaillé
   (des dizaines de coups de gomme), c'est des dizaines de passes par frame.
   **À arbitrer** : c'est le QUATRIÈME mur de la même famille (vitesse→opacité
   en T5, opacité d'effilage en T7, gommage partiel ici). Ils ont tous la même
   racine — notre trait est un ruban à opacité unique composé en une passe. Un
   chantier « alpha par sommet + compositing ordonné » les lèverait tous les
   trois d'un coup. Est-ce qu'il vaut la peine ?

## Tranche 9 — Bibliothèque : la MÉMOIRE de brosse (4 emplacements)

> Ce que la source offre, et ce que nous en portons. Chez Procreate la
> bibliothèque est une collection de FICHIERS (`.brush`) rangés en sets, avec
> duplication, renommage, import/export, Recent/Pinned et recherche. Deux
> morceaux seulement sont portables en l'état, et ce sont ceux-là qui sont
> livrés : la **Brush Size Memory** (4 réglages favoris par brosse, rappelés
> d'un tap) et le **Reset Brush**.
>
> **Pourquoi PAS de sets.** Un set est un dossier de brosses ; nous avons quatre
> MOTEURS fixes plus la gomme, et aucun moyen d'en créer un cinquième. Ranger
> cinq brosses dans des dossiers n'organise rien — ça ajoute un niveau de
> navigation vide. Les sets ne deviennent utiles qu'avec la duplication de
> brosse, qui suppose des brosses-données et non des moteurs codés : c'est un
> chantier, pas une case à cocher (consigné au comparatif §1.3).
>
> **Ce que la mémoire retient, et c'est un écart assumé.** Chez eux un repère ne
> garde que taille + opacité — parce qu'un utilisateur qui veut mémoriser plus
> DUPLIQUE la brosse. Comme nous n'avons pas la duplication à offrir, nos quatre
> emplacements gardent TOUT le modèle par brosse (les douze réglages des
> tranches 4 à 8). C'est notre remplaçant de leur duplication.

1. **Où c'est.** Bouton **Brosses** de la barre haute → le popover est la
   bibliothèque. Sous les curseurs, une rangée **Mémoire** avec quatre boutons,
   et une rangée **Brosse → Réinitialiser**.
2. **Enregistrer.** Règle le Stylo comme tu l'aimes (taille, opacité, lissage,
   et si tu veux : courbe de pression, dynamique, stabilisation, fuseaux, embout
   — tout ce que le Studio règle). Tape un emplacement marqué `+` : il devient
   bleu et affiche `−`. Le bleu veut dire « ce que tu as sous la main est
   exactement ce qui est rangé là ».
3. **Rappeler.** Change tout (ou tape **Réinitialiser**). L'emplacement affiche
   son numéro. Tape-le : **chaque** réglage revient — vérifie-les un par un dans
   le Studio, la courbe de pression comprise. Trace ensuite : le trait doit être
   celui d'avant.
4. **Un trait DÉJÀ POSÉ ne bouge jamais.** Trace un trait, rappelle un
   emplacement très différent (grosse taille, fuseaux à fond, embout droit) :
   le trait posé ne doit pas broncher — ni tout de suite, ni après un zoom
   avant/arrière (c'est là que le moteur recalcule sa géométrie). Mesuré à
   l'identique au pixel, mais c'est ton œil qui tranche.
5. **Oublier.** Tape un emplacement BLEU : il se vide (`+`). Tes réglages, eux,
   ne bougent pas — c'est pour ça que le geste est sans risque : retape le même
   bouton et il est réenregistré à l'identique. **À juger** : ce geste est celui
   de Procreate (taper le repère = rappeler, retaper = supprimer). Est-ce qu'il
   te surprend ?
6. **Chaque brosse a SES quatre emplacements**, gomme comprise. Le Pinceau ne
   voit pas ceux du Stylo. Sous le **lasso**, les quatre boutons sont grisés (il
   n'a pas de brosse) — et donc grisés avec une infobulle qui le dit.
7. **Ça survit au rechargement.** Enregistre, recharge la page (⌘R) : les
   emplacements sont là, par brosse.
8. **Réinitialiser la brosse.** Le bouton rend à la brosse ses réglages
   d'origine — les douze, courbe comprise. Il est **grisé** quand la brosse y
   est déjà : c'est aussi un indicateur (« cette brosse est d'usine »).
9. **Le neutre.** Tant que tu ne touches à rien de tout ça, rien ne change :
   le trait est bit-identique à celui de la tranche 8 (mesuré : même géométrie
   tessellée, au bit, sur le Stylo comme sur la Gomme).
10. **Ce qui N'EST PAS fait, et pourquoi.**
    - **Les sets** : cf. l'encadré ci-dessus. À rouvrir le jour où l'on peut
      DUPLIQUER une brosse.
    - **Nommer un emplacement** : la source ne nomme pas ses repères (ce sont
      des marques sur un curseur). L'infobulle décrit son contenu à la place.
      **À arbitrer** : veux-tu pouvoir les nommer ?
    - **Import/export de brosses** (`.brush`, `.brushset`, `.brushlibrary`) :
      vague 7 (le format d'échange), pas ici.
    - **Recent (8) / Pinned / recherche** : ils n'ont de sens qu'au-delà d'une
      poignée de brosses.
11. **Un défaut voisin, signalé et PAS corrigé** (le protocole interdit de
    mélanger deux sujets dans un diff) : dans ce même popover, la rangée
    **Gomme** (Pixel / Trait) marque bien son bouton actif dans le code, mais
    **ça ne se voit pas** — les deux boutons rendent la même couleur (mesuré :
    `rgb(42,42,46)` des deux côtés). C'est antérieur à cette tranche. La rangée
    Mémoire, elle, écrit sa teinte d'activité directement, donc elle se voit
    (`rgb(47,110,224)`).

## Tranche 10 — QuickMenu radial (touche `q`)

> **Le menu à six secteurs de Procreate**, transposé. Chez eux il s'ouvre par un
> geste tactile ou par `Espace` ; un tap le laisse ouvert jusqu'au choix, un
> maintien suivi d'un glisser le fait choisir au relâché (c'est ce second mode
> qui construit la mémoire musculaire). Six actions, réassignables par appui
> long, et des profils multiples.
>
> **Pourquoi `q` et pas autre chose.** `Espace` est pris par le pan depuis
> l'étape 2. L'**appui long à un doigt** est écarté pour une raison de fond : un
> doigt, chez nous, DESSINE, et un geste humain démarre lentement (leçon n°59) —
> un départ de trait posé est exactement un appui long. On ne met pas un menu
> sur le chemin du trait. Le **tap à quatre doigts** est techniquement à portée
> (`nav.ts` compte déjà les doigts) mais il n'existe pas sur ta machine : un tap
> de trackpad n'est pas un événement tactile sur le canvas. Le livrer aurait été
> livrer une fonctionnalité que tu ne peux pas juger — il est consigné dans
> `docs/tests-tablette.md` comme second déclencheur.
>
> **Position FIXE, au centre.** Chez eux le menu s'ouvre sous le doigt parce que
> c'est le doigt qui l'appelle. Notre déclencheur est une touche : il n'y a pas
> de position naturelle, et aller chercher celle du pointeur aurait demandé de
> le suivre à chaque `pointermove` — du travail sur le chemin du trait, pour un
> menu. Effet de bord plutôt heureux : « en haut = nouveau calque » devient une
> position ABSOLUE, ce qui est meilleur pour la mémoire musculaire.

1. **Ouvrir.** Tape `q`. Six secteurs apparaissent au centre : Nouveau calque,
   Dupliquer, Fusionner, Vider, Désélectionner, Annuler.
2. **Les cinq sorties**, toutes à vérifier (règle UX : jamais d'état sans
   sortie) : `q` de nouveau, **Échap**, un **clic dehors**, le **choix d'une
   action**, et un changement d'onglet. Le clic qui referme ne doit **pas**
   déposer un trait sous le menu.
3. **Le mode MÉMOIRE MUSCULAIRE, c'est celui-là qu'il faut sentir.** Maintiens
   `q`, glisse la pointe sur un secteur (il s'allume), relâche `q` : l'action
   part. C'est le geste que Procreate cherche à installer — dis-moi s'il tombe
   sous la main ou s'il faut changer le seuil (250 ms aujourd'hui).
4. **Le mode TAP.** Tape `q` brièvement : le menu RESTE, tu choisis au clic.
   Un `q` bref ne doit jamais valider tout seul ce que la souris survole.
5. **Les six actions font leur effet** : crée, duplique, fusionne, vide, annule.
   Le menu se referme sur le choix.
6. **Les secteurs indisponibles sont ATTÉNUÉS** (Fusionner sur le calque du
   fond, Désélectionner sans sélection, Annuler sans historique) et ne font
   rien. Ils restent réassignables — c'est voulu : un bouton vraiment désactivé
   ne recevrait plus l'appui long, et son secteur serait perdu à jamais.
7. **Réassigner.** Appui long (~½ s) sur un secteur → la liste des **19
   actions** disponibles. Choisis-en une : le secteur change, et ça survit au
   rechargement. Vérifie que l'appui long ne DÉCLENCHE pas, en plus, l'action
   du secteur.
8. **Pendant un trait, `q` est refusé et le dit** (« Terminez le geste pour
   ouvrir le menu ») — même verrou que ⌘Z et le changement d'outil.
9. **`q` dans un champ de saisie** (renommer un calque) n'ouvre rien.
10. **À juger, et c'est le cœur du gate :**
    - Les **six défauts sont-ils les bons ?** J'ai mis des opérations de CALQUE
      parce que c'est ce qui est enterré chez nous (popover + clic droit), et
      c'est aussi le choix de Procreate. Undo/redo ont déjà trois entrées
      chacun (⌘Z, la sidebar, les taps 2/3 doigts) — je n'en ai gardé qu'un.
      Tout est réassignable : mets-y ce que ta main réclame et dis-le-moi.
    - **`q` est-il la bonne touche ?** Elle est libre et mnémonique, mais c'est
      ta main qui tranche.
    - **Faut-il aussi un bouton dans la barre** (pour l'atteindre à la souris,
      sans clavier) ? Pas fait — je ne voulais pas charger la barre haute sans
      ton avis.
11. **Ce qui N'EST PAS fait, et pourquoi.** Les **profils multiples** de
    Procreate (plusieurs configurations de six, nommées) : écartés, même
    raisonnement que les sets de brosses de la tranche 9 — ils servent qui a
    déjà plusieurs configurations, et nous en avons une. À rouvrir si tu te
    surprends à vouloir deux jeux.

## Tranche 11 — Inertie du pan (le lâcher qui glisse)

> **Le manque était écrit noir sur blanc** dans le comparatif (§1.2) : « le pan
> s'arrête NET là où le doigt s'arrête — écart de sensation direct ». Le viewer
> d'Endless Paper, lui, a une inertie ; c'est la seule ligne de nos sources qui
> en parle : « le pan a la même inertie (momentum décrémenté image par image) ».
>
> **Elle n'est CHIFFRÉE nulle part, et je préfère te le dire que le maquiller.**
> Toutes les constantes calibrées de notre doc EP portent sur le zoom (le
> fameux `1 − 0,0025·Δ`, le lissage à 90 ms). Pour l'inertie j'ai donc pris la
> physique standard — une décroissance exponentielle — et **une seule constante
> de ressenti, qui t'appartient** : τ = 320 ms. Elle se lit ainsi : un lancer
> part à sa vitesse, et la distance totale parcourue vaut cette vitesse × τ.
> Pour un lancer d'1 px/ms : τ=100 ms → 97 px en 0,35 s (sec) ; τ=200 → 194 px
> en 0,70 s ; **τ=320 (aujourd'hui) → 310 px en 1,12 s** ; τ=500 (le réglage
> « normal » d'iOS) → 485 px en 1,75 s (planant). Un seul nombre à changer si
> ta main dit autre chose. **Si tu as Endless Paper sur ton iPad, la meilleure
> mesure du monde est de lancer le canvas là-bas, puis ici.**

1. **Le lâcher LENT ne doit RIEN faire.** Clic-molette (ou Espace + glisser),
   promène la vue doucement, relâche sans élan : la vue s'arrête exactement
   sous le doigt. Aucune dérive, même d'un pixel. Idem si tu **poses** la main
   un instant avant de lever : un lâcher posé ne lance pas.
2. **Le lancer FRANC glisse et s'amortit.** Même geste, mais lancé : la vue
   continue et ralentit jusqu'à l'arrêt, sans à-coup, sans « queue » qui traîne
   à la fin. C'est le point de ressenti n°1 — trop mou, trop vif, ou juste ?
3. **La main reprend TOUJOURS la main.** En pleine glisse : **pose le stylet**
   → arrêt immédiat, et le trait part exactement sous la pointe (pas d'encre
   décalée). Pareil avec la **molette**, la **barre d'espace**, un clic
   n'importe où dans l'interface. Rien ne doit continuer de filer sous ta main.
4. **Au doigt / trackpad tactile** (si tu testes sur une surface tactile) : un
   pan à deux doigts lancé glisse ; un **pincement pur** (zoom sans déplacer le
   centre) ne lance rien ; le **tap à 2 doigts** annule toujours ; et si tu
   **laisses un doigt posé** en levant l'autre, rien ne doit filer — ta main est
   encore sur le canvas.
5. **Le pan TRACKPAD (deux doigts qui défilent, sans clic) n'a PAS d'inertie de
   notre fait**, et c'est délibéré : macOS envoie déjà ses propres événements de
   momentum après que tu as levé les doigts, la nôtre s'y ajouterait. **C'est
   ton geste le plus fréquent : c'est donc à toi de dire si le résultat est bon
   sur ta machine**, parce que là je m'en remets entièrement au système.
6. **Zoom profond puis lancer** (×1000) : la glisse doit garder la même vitesse
   APPARENTE qu'à zoom 1 — elle est calculée en pixels d'écran, pas en unités
   du dessin.
7. **Après un à-coup système** (grosse frame, changement d'onglet, capture
   d'écran) : une glisse en cours peut sembler **REPARTIR** au lieu de s'être
   poursuivie pendant le blocage. C'est le sens conservateur que j'ai choisi —
   jamais de saut, quitte à étirer. À juger : gênant, ou invisible ?
8. **Deux réglages de ressenti secondaires**, si quelque chose te gêne : il faut
   dépasser une certaine vitesse pour que ça glisse (sinon un petit geste
   volontaire dériverait), et le lancer n'est pris en compte que si ton dernier
   mouvement date de moins d'un dixième de seconde (sinon un lâcher soigneux
   partirait tout seul). Dis-moi si l'un des deux te paraît mal réglé.
9. **Un détail que je peux annuler en une ligne** : faire défiler un panneau à
   la molette pendant une glisse l'arrête aussi. J'ai choisi la lecture stricte
   (« toute entrée reprend la main ») ; si ça te surprend, on la limite au
   canvas.
10. **À refaire en `?seed=8000` et `?legacy=1`** : mêmes gestes, même sensation.

## Tranche 12a — Ajuster à l'écran (`F`) + le verrou d'épaisseur se VOIT

> **Deux choses sans rapport, réunies parce qu'elles sont petites.** Le
> « Quick Pinch to Fit Screen » de Procreate transposé au clavier — leur geste
> est un pincement, intestable sur ta machine, et le handbook autorise
> explicitement « sur desktop = molette + touches ». Et la réparation d'un
> manquement que le comparatif §1.2 relevait noir sur blanc : le **verrou
> d'épaisseur** existe depuis l'étape 2, mais **rien à l'écran ne disait s'il
> était actif** — un état sans indicateur, exactement ce que tu refuses.
>
> **La rotation du canvas, elle, est REPORTÉE à la vague 6**, et je veux que ce
> soit toi qui tranches. Ce n'est pas une tranche mais un chantier moteur : la
> caméra n'a aucun angle, sept endroits du rendu posent leurs objets en
> translation+échelle pure, et le culling raisonne sur un rectangle aligné qui
> deviendrait un quad tourné — jusqu'à deux fois plus de surface à requêter à
> 45°, donc un coût qui change sur le chemin du trait. S'ajoute que tu ne peux
> pas juger le geste principal (pincer-tourner) sur un MacBook, et qu'**Endless
> Paper ne fait pas tourner son canvas non plus**. La proposition complète est
> écrite dans le plan (ligne 12b), prête à servir : `R` + glisser, crans de 15°
> à Maj, aimantation aux quarts de tour, pastille cliquable pour revenir à 0°.

1. **Le cadrage.** Dessine deux ou trois choses éloignées, promène-toi, puis
   tape **`F`** : tout ton dessin doit entrer dans l'écran, centré, avec une
   petite marge (5 % du plus petit côté — 40 px sur cet écran). Le voyage se
   fait avec le même glissé que le zoom molette (~90 ms), pas d'un coup sec.
2. **Re-taper `F` te ramène EXACTEMENT où tu étais.** C'est la parité du
   handbook (« geste inverse = zoom précédent »). Un troisième appui recadre.
3. **La main reprend toujours la main.** Après un `F`, bouge la vue d'une façon
   ou d'une autre (molette, deux doigts, espace+glisser, un lancer d'inertie) :
   le `F` suivant doit RECADRER, pas te renvoyer à la pose d'avant — le retour
   ne vaut que tant que tu n'as touché à rien.
4. **Ce qui ne compte pas dans le cadrage** : un **calque à l'œil fermé** (son
   encre ne doit pas tirer la vue vers une zone vide) et les coups de **gomme**
   (ils ne portent pas d'encre). À vérifier : masque un calque, tape `F`, la
   vue doit se resserrer sur ce qui reste.
5. **Les cas bêtes.** Rien de visible (tous les calques masqués) → la vue ne
   bouge pas et un bandeau le DIT. Pendant un trait ou un glissement de
   sélection, `F` est refusé et le dit aussi. `F` tapé dans un champ de saisie
   n'ajuste rien.
6. **À JUGER — un seul point, mais il compte** : **un dessin minuscule.** Si tu
   n'as qu'un point à l'écran, `F` zoome dessus jusqu'à le remplir (mesuré :
   ×60). C'est la définition littérale d'« ajuster au contenu », et c'est
   réversible d'un second `F` — mais si ça te paraît violent, je peux plafonner
   le zoom d'agrandissement (par exemple : ne jamais dépasser l'échelle à
   laquelle le trait a été dessiné). Dis-moi.
7. **Le cadrage est aussi dans le QuickMenu** (`q` → appui long sur un secteur →
   « ⤢ Ajuster »). C'est la MÊME fonction, pas un second chemin.
8. **Le verrou d'épaisseur.** Un nouveau bouton (cadenas) dans la barre de
   gauche, entre l'opacité et Annuler/Rétablir. Il s'allume en bleu quand le
   verrou est actif. Les **trois entrées doivent montrer le même état** : la
   touche `k`, ce bouton, et l'action « ⇔ Épaisseur » du QuickMenu — allume par
   l'une, éteins par l'autre, l'indicateur doit suivre à chaque fois.
9. **Ce que ce bouton change à la barre de gauche** : elle grandit de 40 px, et
   comme elle est centrée verticalement, **les curseurs Taille/Opacité montent
   de 20 px et Annuler/Rétablir descendent de 20 px**. C'est mesuré, c'est le
   prix d'un contrôle en plus — dis-moi si ta main s'y perd.
10. **Une question ouverte pour toi** : le verrou d'épaisseur doit-il **survivre
    au rechargement** de la page ? Aujourd'hui non (il repart éteint à chaque
    session). Procreate traite l'équivalent comme une préférence persistante.
    Rien n'est persisté tant que tu n'as pas tranché.

## Tranche 13 — Inclinaison du stylet (tilt → largeur)

> **C'est LA tranche que seule ta Wacom peut juger**, et il y a une question
> avant toutes les autres : **est-ce que ton stylet remonte son inclinaison ?**
> Le standard web garantit les champs (`tiltX`/`tiltY`), mais ils valent **0 par
> défaut** pour tout appareil sans capteur — souris, doigt, et les stylets Wacom
> d'entrée de gamme, qui n'ont pas de détection d'inclinaison. Un stylet
> parfaitement vertical et un stylet sans capteur produisent donc EXACTEMENT la
> même chose : rien. Je ne pouvais pas trancher ça sans ton matériel, alors j'ai
> câblé de quoi le voir — c'est le point 1, et il commande tout le reste.
>
> **Ce que Procreate attache à l'inclinaison, et ce que j'ai livré.** Leur
> section Apple Pencil propose quatre cibles : **Size, Opacity, Gradation,
> Bleed**. Une seule est atteignable honnêtement chez nous :
> - **Taille** — livrée.
> - **Opacité** — c'est le mur de l'alpha par sommet, le même qu'en 4.5
>   (vitesse→opacité), 4.7 (opacité d'effilage) et 4.8 (opacité de gomme) :
>   notre trait porte UN alpha et son ruban se recouvre lui-même. Cinquième
>   instance de la même famille ; un seul chantier les lèverait toutes.
> - **Gradation** — c'est du GRAIN qui s'étale quand on couche le crayon. Nous
>   n'avons ni grain ni texture : le ruban est une surface pleine.
> - **Bavure (Bleed)** — moteur humide. Nous n'en avons pas.
>
> **L'AZIMUT** (la direction vers laquelle le stylet penche) n'est PAS livré, et
> pas par manque de temps : il n'a de sens qu'avec une pointe biseautée
> orientable, comme une plume de calligraphie. Notre embout « rectangulaire »
> (4.8) coupe les EXTRÉMITÉS droit, ce n'est pas un biseau — le ruban se
> construit toujours perpendiculairement au déplacement. Lui donner un sens
> demanderait une pointe elliptique orientée, c'est-à-dire le chapitre *Shape*
> du handbook, pas celui de l'Apple Pencil. Je ne l'ai pas forcé.

1. **D'ABORD : ton stylet parle-t-il ?** Appuie sur **`d`** (overlay de
   diagnostic) et trace en couchant le stylet. La ligne « inclinaison » affiche
   soit un angle qui bouge — ton matériel remonte le tilt, tout le reste de
   cette liste a un sens — soit **« — (aucun tilt remonté) »**, et alors la
   tranche est inerte chez toi : dis-le-moi, ce n'est pas un bug, c'est ton
   stylet. Le Studio le dit aussi : section **Apple Pencil**, ligne « Ton
   stylet », après avoir tracé un trait dans le bloc d'essai.
2. **Le réglage.** Studio → Apple Pencil → **Inclinaison → taille** (0 à 100 %)
   et **Seuil** (l'angle où l'effet commence). À 0 %, le seuil est grisé : il ne
   pilote rien tant que l'amplitude est nulle.
3. **L'angle mort, et c'est le point de ressenti.** Un stylet tenu normalement
   est déjà incliné de 20 à 40° : sans seuil, l'effet serait actif en
   permanence et tu ne verrais pas un réglage mais un décalage. Le seuil est à
   **45°** d'usine. Trace normalement : **rien ne doit changer**. Puis couche la
   pointe franchement : le trait s'élargit. **Le seuil est-il au bon endroit
   pour ta main ?** C'est le chiffre que j'attends de toi.
4. **L'amplitude.** À 100 %, un stylet à plat (90°) triple la largeur. C'est mon
   choix — un crayon posé sur sa tranche fait à peu près ça. Trop ? Pas assez ?
5. **Ça ne bouge que la LARGEUR**, et rien d'autre : ni l'opacité, ni le grain
   (cf. l'encadré). Si tu attendais l'ombrage au crayon incliné, c'est
   exactement ce qui manque, et c'est un chantier, pas un curseur.
6. **Un trait posé ne bouge JAMAIS.** Trace, puis tire le curseur : les traits
   déjà là ne changent pas d'un pixel — comme la pression et la vitesse, le
   réglage s'applique à la saisie. Seul le **bloc d'essai** du Studio se refait
   sous ta main (il garde le geste brut pour ça).
7. **Par brosse**, comme tout le reste : règle le Pinceau, passe au Stylo, il a
   son propre réglage. Les **emplacements de mémoire** (4.9) le capturent et le
   rappellent ; « Réinitialiser la brosse » le remet à zéro.
8. **À la souris, rien ne se passe** — et c'est correct, pas une panne : une
   souris n'a pas d'inclinaison. Le bloc d'essai le dira aussi (« aucune
   inclinaison remontée »).
9. **Ce que je n'ai PAS pu tester** : ton matériel. Tout le reste est mesuré au
   banc avec des inclinaisons synthétiques (0°/30°/60°/80° → largeur 6/6/10/12
   px), mais un `PointerEvent` fabriqué n'est pas une Wacom. Si l'angle affiché
   au point 1 te paraît faux (une inclinaison franche qui lit 15°, ou qui saute),
   dis-le : ce serait la conversion à revoir, et je n'ai aucun moyen de la
   vérifier sans toi.

## Tranche 14 — Prédiction d'entrée (la pointe qui colle)

> **CE QUE C'EST, EN UNE PHRASE.** Le ruban sous ta pointe est prolongé de
> quelques millisecondes d'AVANCE, calculées sur la vitesse de ton geste, et
> cette avance est effacée dès que le vrai point arrive. **Rien de prédit n'est
> enregistré** : les points du trait restent strictement ceux de ta main
> (prouvé au banc — empreinte des points identique au bit, prédiction allumée
> ou éteinte).
>
> **ELLE EST ÉTEINTE D'USINE**, et c'est un choix à trancher : le neutre est
> alors rigoureusement le trait d'avant la tranche. C'est TOI qui décides si
> elle mérite d'être allumée par défaut, et à combien.
>
> **Où** : Studio (bouton « modifier ») → section **Stabilisation** → tout en
> bas, curseur **Prédiction**. Il est là parce que c'est l'autre bout du même
> échange : les trois curseurs du dessus achètent de la stabilité AVEC de la
> latence, celui-ci en rend. Il est **GLOBAL** (pas par brosse) : c'est ta
> latence, pas une propriété de stylo.

1. **L'A/B, et c'est LE test.** Prédiction à 0 : trace vite, en zigzag, en
   spirale. Puis 12 ms : refais exactement les mêmes gestes. **La pointe
   colle-t-elle mieux ?** Si tu ne vois aucune différence, dis-le — ça veut
   dire que ta chaîne (écran + stylet) est déjà assez rapide, et alors la
   fonction ne mérite pas d'être allumée. Fais l'aller-retour plusieurs fois :
   le premier essai ment toujours un peu.
2. **La rétractation en fin de geste, le défaut annoncé.** Trace un trait
   RAPIDE et lève le stylet en pleine vitesse (une virgule, un accent). Au
   lâcher, l'encre se raccourcit un peu — jusqu'à ~30 px à pleine vitesse à
   12 ms. C'est la « correction de fin de trait » : le provisoire prédit est
   remplacé par le vrai. **Est-ce que ça se voit ? Est-ce que ça gêne ?**
   C'est la question qui décide du réglage par défaut.
3. **L'arrêt net.** Trace vite et ARRÊTE la pointe d'un coup sans la lever.
   L'avance doit disparaître immédiatement — pas de moustache d'encre qui
   dépasse et qui reste. (Mesuré : un seul échantillon immobile suffit à tout
   rétracter, 0 px de dépassement à 1,5 et 2,5 px/ms.)
4. **La pointe posée immobile.** Pose le stylet, trace, puis GARDE-LE immobile
   sur le papier plusieurs secondes. Rien ne doit rester en avant de la pointe.
   (Mesuré : l'avance fond en 50 ms et l'image redevient identique **au pixel**
   à celle d'un trait sans prédiction.)
5. **La même pause, mais au bout d'un TRÈS long trait.** Trace sans lever la
   pointe pendant 10-20 secondes (un gribouillis continu, une spirale), puis
   fige la main sans lâcher. La rétractation demande alors 3 frames de calcul
   au lieu d'une : mesuré **1,0 ms par frame à 3 000 points, 2,0 ms à 6 000**,
   trois frames et pas une de plus. C'est exactement ce que coûtait déjà chaque
   frame pendant que tu traçais — mais si tu sens un micro-accroc au moment où
   tu t'arrêtes sur un trait très long, c'est là qu'il serait, et je veux le
   savoir.
6. **Les virages.** Trace vite un virage serré (un S, une boucle). L'avance se
   raccourcit d'elle-même dans les courbes (mesuré : −11 à −26 % sur un angle
   droit) ; ce qu'il faut regarder, c'est si la pointe **coupe le virage** de
   façon visible avant de se corriger.
7. **Combien de millisecondes ?** Le curseur va de 0 à 20 ms par pas de 2. La
   lecture juste en dessous annonce l'avance en pixels à geste rapide
   (12 ms → « ~30 px devant la pointe »). Essaie 6, 12, 20. **Où est ton
   point d'équilibre entre « ça colle » et « ça déborde » ?**
8. **Avec la stabilisation.** Monte le Filtre de mouvement et/ou la
   Stabilisation, puis la prédiction. Les deux doivent s'additionner
   proprement : la stabilisation retarde, la prédiction avance. Le panneau
   affiche maintenant les trois chiffres côte à côte — dis-moi s'il est
   lisible ou s'il est devenu un tableau de bord illisible.
9. **La gomme.** La gomme en mode **Pixel** trace comme une brosse : elle
   prédit donc pareil. Efface vite et regarde si l'aperçu de la gomme te
   paraît juste. (Le mode Trait, lui, ne trace rien : rien à prédire.)
10. **QuickShape.** Trace un cercle et garde la pointe posée : la forme
   parfaite doit apparaître exactement comme avant. (Mesuré : les points de la
   forme sont identiques AU BIT avec et sans prédiction — la détection ne voit
   jamais l'avance.)
11. **Le témoin.** Touche **`d`** (overlay de diagnostic) : une ligne
    « prédiction » affiche l'avance du moment en pixels pendant que tu traces,
    et « — » quand elle est éteinte ou que la pointe est à l'arrêt. C'est le
    seul moyen de savoir si elle travaille — une prédiction est invisible en
    tant que telle (leçon n°64).
12. **Ce que je n'ai PAS pu tester** : ta Wacom. Tout est mesuré avec des
    événements fabriqués à 240 Hz exacts. Sur du vrai matériel, deux choses
    peuvent différer et je veux ton avis : la cadence réelle de ton stylet (si
    elle est basse, l'avance sera plus saccadée) et la latence de ton écran
    (si elle est haute, il en faudra plus). **Et un point d'API** : Chrome
    expose `getPredictedEvents()` (la prédiction du navigateur), je ne m'en
    sers PAS et c'est délibéré — elle rend des points BRUTS, alors que notre
    ruban suit des points FILTRÉS par tes réglages de stabilisation ; les
    mélanger ferait un coude à la jonction. Si tu veux qu'on essaie quand
    même l'autre voie un jour, c'est un chantier à part.
13. **Le réglage se garde** entre les sessions (comme le tilt et la
    stabilisation), y compris quand tu ouvres une page de banc `?seed=`. Si
    tu le laisses allumé, il l'est partout.

## Tranche 15 — Scrub à trois doigts (vider le calque)

> **RIEN À TESTER SUR TON MAC, et c'est le point important.** La source décrit
> un geste à TROIS DOIGTS (« Three-Finger Scrub », handbook
> `interface-gestures.md:87`) : un trackpad n'envoie pas d'événements tactiles
> au canvas, donc ce geste est injouable sur ta machine. Il est implémenté et
> mesuré au banc ; son test manuel est **groupé dans `docs/tests-tablette.md`
> § 6** avec le reste du tactile. C'est la même décision que pour le tap à
> quatre doigts de la tranche 10.
>
> Ce que ça veut dire pour ton feu vert de fin de vague : cette tranche est la
> seule que tu ne peux pas juger. Si tu veux la refuser tant qu'elle n'est pas
> passée sous une vraie main, c'est légitime — dis-le et on la sort du merge.

1. **La seule chose vérifiable au Mac : la non-régression.** Le tap à 2 doigts
   (annuler) et à 3 doigts (rétablir) doivent marcher comme avant sur une
   tablette ; au Mac, vérifie simplement que ⌘Z / ⇧⌘Z et les boutons de la
   sidebar sont intacts, et que le pan/zoom n'a pas bougé.
2. **Le chemin de vidage, lui, se teste** : QuickMenu (`q`) → « ⌫ Vider », ou
   clic droit sur une rangée du panneau → « Vider le calque ». Le scrub
   n'appelle rien d'autre que ça — même code, même pas d'undo unique.
3. **Ruler Snap n'est PAS dans cette tranche** : voir la note du rapport. Le
   comparatif le rangeait en vague 4, il rejoint la vague 6 avec le reste du
   sous-système d'accrochage — c'est un arbitrage à confirmer.

## Tranche 16 — Divergences de calibrage EP (tranche de VÉRIFICATION)

> **Cette tranche ne change AUCUNE ligne de code, et c'est son résultat.** Elle
> répond à une question : notre caméra est-elle encore calibrée sur Endless
> Paper, ou a-t-elle dérivé au fil de quinze tranches ? J'ai mesuré chaque
> événement de molette contre la formule de `analyse-zoom-endlesspaper.md`
> plutôt que de relire le code.
>
> **Ce qui est EXACT, mesuré** : un cran de souris donne ×1,25 en avant et
> ×0,75 en arrière ; trois crans donnent **×1,953125**, exactement le chiffre
> de vérification écrit dans le document de calibrage ; le pincement trackpad
> léger et moyen suit la formule à la sixième décimale ; la constante de
> lissage vaut **90,0 ms** (mesurée sur onze pas, pas déduite du code) ; la
> page elle-même n'est jamais mise à l'échelle. **Le zoom que tu as validé à
> l'étape 2 n'a pas bougé d'un iota — c'est le point 1 ci-dessous.**
>
> **Trois écarts trouvés, aucun corrigé**, parce qu'aucun n'est un bug franc :
> deux sont des choix documentés, un est un réglage de sensation qui
> t'appartient. Ils sont dans les points 2 à 4.

1. **LE POINT QUI COMPTE — le zoom n'a pas changé.** Molette sur le canvas,
   trackpad et souris : ça doit être EXACTEMENT ce que tu connais depuis
   l'étape 2. Si quoi que ce soit te paraît différent, c'est une régression et
   je veux le savoir tout de suite — rien n'a été touché, donc rien ne devrait
   avoir bougé.
2. **À TRANCHER — le pincement trackpad RAPIDE.** Nous bornons le delta de
   chaque événement à ±120, ce qu'EP ne fait pas. Sur un pincement lent ou
   moyen, aucune différence. Sur un pincement **très rapide**, notre zoom est
   plus sage : ×1,19 par événement là où EP ferait ×1,31, et surtout ×0,81 au
   dézoom là où EP ferait ×0,53. **Pince aussi vite que tu peux** : est-ce que
   le zoom te paraît mou, ou bien juste ? Si tu le trouves mou, je retire la
   borne et tu retrouves la brutalité d'EP. Détail piquant : cette borne avait
   été écrite « pour lisser les souris à crans », et sur les souris à crans
   elle ne fait rien du tout — elle n'agit que sur le trackpad, où ce n'était
   pas l'intention.
3. **À TRANCHER — un défilement peut être pris pour un cran de souris.** Pour
   distinguer une molette d'un trackpad, nous regardons la forme du delta
   (entier, ≥ 100, sans composante horizontale). Un défilement à deux doigts
   très rapide, parfaitement vertical, peut cocher les trois cases : il
   **zoome alors au lieu de faire glisser la vue**. Mesuré en laboratoire ; je
   ne sais pas si ton trackpad produit ce cas. **Si tu as déjà eu un zoom
   surprise en faisant défiler vite, c'est ça** — dis-le et je durcis la règle.
   Sinon on n'y touche pas : la source EP ne donne pas sa propre règle, donc
   je serais en train de deviner.
4. **À RE-CONFIRMER — la molette au-dessus des panneaux.** Chez EP, la molette
   est confisquée partout. Chez nous elle fait défiler les panneaux
   normalement (c'est toi qui l'avais demandé : « simplifier le scroll dans la
   partie »). Toujours d'accord ?
5. **Deux divergences que je n'ai PAS touchées et qui ne se sentent pas** : EP
   a un troisième profil de périphérique dont la règle de sélection n'est pas
   dans nos sources (l'implémenter serait deviner), et notre conversion des
   deltas « en lignes » utilise 16 px fixes là où EP calcule la hauteur de
   ligne — sans effet mesurable, parce que ce cas est de toute façon traité
   comme un cran.
