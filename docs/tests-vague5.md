# Tests manuels différés — vague 5 (couleurs avancées)

> **Régime marathon (décision Reda 2026-07-29)** : aucun arrêt de tranche pour
> test manuel. CHAQUE tranche committée ajoute ici sa section de tests ressentis,
> au fil de l'eau. Le gate est **GLOBAL et fusionné** : on déroule
> `docs/tests-vague4.md` en entier, PUIS ce fichier, dans une seule session de
> `gate-etape` avec Reda. Rien ne part sur `main` sans son « c'est bon ».
>
> Rappel matériel : les tests stylet (pipette au maintien, pression) se font avec
> la Wacom ; tout ce qui exige un écran tactile (zoom au pincement du disque,
> pipette à deux doigts, appui long tactile) est **hors banc** et rejoint
> `docs/tests-tablette.md`, comme le scrub à trois doigts de la 4.15.

<!-- Chaque tranche ajoute : ## Tranche N — <nom> ; puis une liste numérotée de
     gestes à faire et de ce qui doit être ressenti ou vu. Convention de la
     vague 4 : le point 1 de chaque section est TOUJOURS « le neutre » (ce qui ne
     doit PAS avoir bougé), les divergences assumées sont encadrées en citation,
     et chaque question ouverte se termine par ce qu'on fera de la réponse. -->

## Ordre de passage conseillé

<!-- À rédiger en fin de vague, une fois les 10 tranches committées. Modèle :
     docs/tests-vague4.md § DOSSIER DE GATE — le NEUTRE d'abord (dessiner deux
     minutes sans rien toucher : le trait, le zoom, l'undo, les calques et LA
     COULEUR COURANTE d'hier n'ont pas bougé), puis les sections dans l'ordre du
     fichier. -->

## Tranche 1 — coquille à onglets + modèle unique de couleur

Rien de neuf ne se voit sur le canvas : cette tranche est la MAISON (en-tête,
onglets, pied), plus la factorisation du porteur de pointeur. Le juge est donc
surtout la MAIN sur le panneau, et le point 1 est celui qui compte.

1. **LE NEUTRE — ne pas ouvrir le panneau.** Dessiner deux minutes comme
   d'habitude : trait, zoom, undo, gomme, calques. Rien ne doit avoir bougé.
   *Mesuré :* empreinte des points ET des pixels strictement identique avant /
   après le diff, dans les trois modes (`?seed=1`, dense `?seed=8000`,
   `?legacy=1`), et zéro appel de dessin dans le panneau tant qu'il est fermé.
2. **Ouvrir le panneau (`C`, le bouton de la barre, ou « ◍ Couleurs »).** Le
   sélecteur complet s'ouvre DIRECTEMENT — il n'y a plus le second clic sur le
   gros pastillon d'avant. Est-ce que ça va, ou est-ce qu'il manque l'état
   compact ? *(divergence n°1 ci-dessous)*
3. **Le carré sat/val, à la main.** Poser, glisser, relâcher : la couleur doit
   suivre exactement comme avant, sans accroc ni saut. Puis les gestes qui ont
   déjà cassé une fois : relâcher HORS du panneau, quitter l'onglet Chrome en
   plein glissement, revenir. Après chacun, bouger la souris **sans rien
   presser** au-dessus du carré : la couleur ne doit PLUS changer.
4. **Les trois curseurs Teinte / Saturation / Luminosité.** Chaque piste montre
   le résultat (elle se recolore quand les deux autres bougent), la valeur
   s'affiche en clair (0-360°, 0-100 %). Refaire le point 3 sur un curseur :
   les mêmes protections doivent tenir sur une surface qui n'a pas une ligne de
   code à elle.
5. **L'en-tête, deux carrés.** À gauche la couleur actuelle, à droite la
   précédente. Choisir trois couleurs de suite : le carré de droite doit
   toujours montrer celle d'AVANT, et surtout ne pas frémir pendant un
   glissement. Le champ hexadécimal est juste à côté, sur tous les onglets.
6. **Une pastille ou une touche 1-6 pendant que le panneau est ouvert.** Le
   réticule du carré et les trois curseurs doivent SAUTER sur cette couleur, et
   l'hexa aussi. *(Avant, ils restaient sur l'ancienne teinte : cliquer la
   pastille rouge puis glisser dans le carré rendait du bleu.)*
7. **Le pied et la barre d'onglets.** Les 6 pastilles + les perso sont en bas,
   « + palette » ajoute la couleur courante, le clic droit retire une perso.
   L'onglet « Classique » est seul et marqué en bleu : c'est la maison, les
   quatre autres arrivent aux tranches 2 à 6. Est-ce qu'un onglet unique gêne,
   ou est-ce qu'il rassure ?
8. **Le fond de canvas (panneau Calques → rangée « Fond de canvas »).** Le
   bandeau bleu s'affiche, le glissement dans le carré change le fond en direct,
   le relâcher l'engage, et refermer le panneau rend la main à la brosse.
   *Mesuré identique avant / après le diff, aperçu et engagement compris.*

> **Divergences assumées, à trancher.**
> **(1)** Le sélecteur est désormais TOUJOURS déplié quand le panneau est
> ouvert ; le gros pastillon qui le dépliait a disparu, remplacé par la paire
> actuel/précédent de l'en-tête. C'est le comportement de Procreate (un seul
> geste ouvre la maison entière) et ça supprime un état — mais ça supprime aussi
> la vue compacte « juste les 6 pastilles ». Si Reda la veut, elle revient en
> une ligne.
> **(2)** Le champ hexadécimal vit dans l'en-tête COMMUN, visible sur tous les
> onglets. Chez Procreate il est dans l'onglet Valeur (tranche 4). Le juge est
> au clavier : l'hexa y est l'entrée la plus rapide, et l'enterrer d'un onglet
> serait une régression d'accès.
> **(3)** Une couleur choisie ailleurs (pastille, touche 1-6, pipette) est
> maintenant ADOPTÉE par le modèle du sélecteur. C'est une correction — avant,
> le panneau et la couleur courante étaient deux vérités — mais c'est un
> changement de comportement visible, donc il se dit.

## Tranche 2 — Disque (le sélecteur par défaut)

<!-- à remplir au commit de la tranche -->

## Tranche 3 — Harmonie (5 modes)

<!-- à remplir au commit de la tranche -->

## Tranche 4 — Valeur (précision numérique)

<!-- à remplir au commit de la tranche -->

## Tranche 5 — Primary / Secondary, History, comparaison

<!-- à remplir au commit de la tranche.
     HÉRITÉ DE LA T1, à trancher ici : sous ciblage `pickFor` (fond de canvas),
     la paire actuel/précédent de l'en-tête mélange deux référentiels — le carré
     de gauche montre la couleur du FOND en cours de choix, celui de droite la
     dernière couleur de BROSSE engagée. Les deux carrés ne se comparent donc
     pas pendant un ciblage. La T5 doit décider : geler la paire pendant un
     ciblage, lui donner sa propre mémoire par destination, ou l'assumer. -->


## Tranche 6 — Palettes multiples (Compact / Cards)

<!-- à remplir au commit de la tranche -->

## Tranche 7 — Panneau détachable (Color Companion)

<!-- à remplir au commit de la tranche -->

## Tranche 8 — Les 6 thèmes de canvas EP

<!-- à remplir au commit de la tranche -->

## Tranche 9 — Color Dynamics par trait

<!-- à remplir au commit de la tranche -->

## Tranche 10 — Pipette pro

<!-- à remplir au commit de la tranche -->

## Arbitrages

<!-- Choix faits en autonomie qui attendent le oui/non/plus tard de Reda. Un par
     ligne, numérotés, chacun renvoyant à sa section de tests. Les candidats déjà
     connus au cadrage (à confirmer ou remplacer au fil des tranches) :

     - le champ hexa gardé dans l'en-tête commun au lieu de l'onglet Valeur (T1) ;
     - le Disque continu contre la roue EP à 119 couleurs discrètes (T2) ;
     - l'History capturée à l'USAGE ENGAGÉ et non au geste de choix (T5) ;
     - les six jeux de couleurs des thèmes EP, qui sont les NÔTRES (T8) ;
     - le jitter de couleur PAR TRAIT seulement — 6e mur de la famille
       « attribut par sommet » (T9) ;
     - la loupe de pipette temps réel contre le prélèvement au relâcher, selon
       ce que la mesure du stall GPU autorise (T10) ;
     - ARBITRAGE B du comparatif (§3) : *veux-tu pouvoir remplir la zone
       délimitée par tes traits ?* — il commande ColorDrop, SwatchDrop,
       Reference layer, Live Paint et Shape Builder d'un seul coup.           -->

## Réserves dites franchement

<!-- À remplir en fin de vague. Ce qui n'a PAS pu être prouvé, et pourquoi :
     mesures sous rasterisation logicielle, gestes tactiles hors banc, coûts
     dérivés plutôt que mesurés (une fonctionnalité qui n'existe pas ne se
     mesure pas), migrations de localStorage éprouvées sur données de banc et
     non sur les palettes réelles de Reda. -->
