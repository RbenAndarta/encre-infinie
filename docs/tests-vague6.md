# Tests manuels différés — vague 6 (sélections & transform pro)

> **Régime marathon (décision Reda 2026-07-29)** : aucun arrêt de tranche pour
> test manuel. CHAQUE tranche committée ajoute ici sa section de tests ressentis,
> au fil de l'eau. Le gate est **GLOBAL et cumulatif** : on déroule
> `docs/tests-vague4.md`, puis `docs/tests-vague5.md`, puis ce fichier, dans une
> seule session de `gate-etape` avec Reda. Rien ne part sur `main` sans son
> « c'est bon ».
>
> **Particularité de cette vague** : elle rouvre du code que Reda a DÉJÀ testé et
> validé (le lasso de la 3E, la découpe du moteur-ordre, le cutter de la branche
> `outil-cutter`). Le neutre n'y est donc pas seulement « rien n'a bougé » : c'est
> « ce que tu avais validé se comporte encore exactement pareil ». Chaque section
> commence par ce rappel-là.
>
> Rappel matériel : tout ce qui exige un écran tactile (pincement à deux doigts
> pour la rotation du canevas, gestes de sélection multi-touch) est **hors banc**
> et rejoint `docs/tests-tablette.md`, comme le scrub à trois doigts de la 4.15.
> Le stylet Wacom sert pour tout ce qui touche la pression des morceaux découpés.

<!-- Chaque tranche ajoute : ## Tranche N — <nom> ; puis une liste numérotée de
     gestes à faire et de ce qui doit être ressenti ou vu. Convention de la
     vague 4, conservée : le point 1 de chaque section est TOUJOURS « le neutre »
     (ce qui ne doit PAS avoir bougé), les divergences assumées sont encadrées en
     citation, et chaque question ouverte se termine par ce qu'on fera de la
     réponse. -->

## Ordre de passage conseillé

<!-- À rédiger en fin de vague, une fois les tranches committées. Modèle :
     docs/tests-vague4.md § DOSSIER DE GATE — le NEUTRE d'abord (dessiner deux
     minutes sans rien toucher, puis faire un lasso simple et déplacer : le
     geste de la 3E qu'il a validé doit être intact), puis les sections dans
     l'ordre du fichier, en gardant la ROTATION DU CANEVAS pour la fin (c'est
     elle qui touche le chemin chaud). -->

## Arbitrages qui attendent Reda dans cette vague

<!-- Repris de docs/plan-vagues.md § vague 6 et complétés au fil des tranches.
     Chacun est une question à lui poser au gate, avec ce qu'on fera de sa
     réponse. -->

1. **Surligneur tranché** (leçon n°68) — trancher net une encre translucide y
   ouvre une couture claire (**1 264 px** contre 155 pour l'arrondi). Faut-il un
   bout net qui se voit, ou un bout arrondi qui ment un peu sur la coupe ?
   *Ce qu'on en fait :* si « net », `netCut` s'étend au translucide et la couture
   devient un défaut assumé et écrit ; si « arrondi », la règle actuelle
   (net = opaque seulement) est gravée et cesse d'être une réserve.
2. **Teinte de sélection** (leçon n°67) — 0,45 d'alpha sur de l'encre opaque
   rend 251/255 : invisible. Corrigée en tranche 1 ; la question qui reste est
   le DOSAGE ressenti (trop discret / juste / criard) et le choix hachures
   animées vs. teinte.
   *Ce qu'on en fait :* son mot fixe la valeur par défaut, définitivement.

3. **Ruler Snap : accrocher le premier point DÉPLACE l'encre sous la pointe**
   (tranche 19, reporté de la vague 4). C'est la seule chose que la règle n°1 du
   projet refuse. Livré **éteint par défaut**.
   *Ce qu'on en fait :* s'il le sent bien, il devient un réglage recommandé ;
   sinon il reste éteint et l'accrochage ne vaut que pour la transformation.
4. **Feather en vectoriel** (tranche 8) — il n'y a pas de masque à flouter :
   l'adoucissement porte sur le RENDU du bord, pas sur l'appartenance. C'est une
   divergence Procreate, pas un manque.
   *Ce qu'on en fait :* son mot dit si l'effet obtenu tient lieu de Feather ou
   si la rangée reste « non livrée ».
5. **Distort sans fidélité de largeur** (tranche 18) — une homographie n'a pas de
   facteur d'échelle unique, et le rayon est baké par point.
   *Ce qu'on en fait :* si la déformation de largeur le gêne, on paie un rayon
   par point recalculé ; sinon la divergence est écrite et close.
6. **Simplify** (tranche 16) — simplifier un tracé, c'est rééchantillonner une
   LARGEUR autant qu'une polyligne (leçon n°59).
   *Ce qu'on en fait :* si le résultat épaissit ou pince, la tranche rétrécit à
   « simplifier sans toucher au rayon ».

<!-- Les tranches suivantes ajoutent leurs propres arbitrages ici. -->

## Réserve de méthode ouverte par le cadrage (2026-07-29)

**La découpe différée est DÉJÀ livrée et gatée** (feu vert Reda 2026-07-27,
`ce34c22`, mergée sur `main`) — le cadrage l'avait inscrite comme tranche à
écrire, à tort. Ce qui reste ouvert n'est pas le code mais **la mesure de son
bénéfice de bord** : elle est censée avoir fermé structurellement la fuite du
garde anti-redécoupe (leçon n°62 — à 100 000 traits, caméra épinglée, rejouer le
même lasso créait 62 puis 36 morceaux), et **personne ne l'a remesuré depuis**.
La tranche 2 s'en charge ; tant que le compte n'est pas 0, c'est une hypothèse et
non un acquis.
