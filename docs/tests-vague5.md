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

<!-- à remplir au commit de la tranche -->

## Tranche 2 — Disque (le sélecteur par défaut)

<!-- à remplir au commit de la tranche -->

## Tranche 3 — Harmonie (5 modes)

<!-- à remplir au commit de la tranche -->

## Tranche 4 — Valeur (précision numérique)

<!-- à remplir au commit de la tranche -->

## Tranche 5 — Primary / Secondary, History, comparaison

<!-- à remplir au commit de la tranche -->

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
