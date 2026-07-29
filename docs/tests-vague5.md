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

1. **LE NEUTRE — ne pas ouvrir le panneau.** Dessiner deux minutes : rien ne
   doit avoir bougé. *Mesuré :* empreintes de points ET de pixels identiques à
   celles de la tranche 1, dans les trois modes.
2. **Ouvrir le panneau : c'est le Disque qui s'affiche**, pas le Classique.
   C'est le défaut de Procreate et celui d'Endless Paper.
3. **L'anneau de teinte.** Poser et tourner : la couleur suit. Puis le geste
   piège — partir de l'anneau et **glisser vers le centre** : seule la teinte
   doit bouger, la saturation et la luminosité doivent rester où elles étaient.
   *(Sans le verrou de zone, elles sautaient à 50/50 — mesuré.)*
4. **Le disque intérieur.** Saturation de gauche à droite, luminosité de bas en
   haut, comme dans Procreate. Les quatre coins du carré tombent hors du cercle
   et ne sont donc **pas atteignables ici** : quand la couleur courante est un
   de ces coins (blanc pur venu d'une pastille), le réticule se pose au bord
   **en pointillés** pour dire qu'il ne montre pas la valeur exacte.
5. **Double-clic dans le disque = valeurs pures**, et un bandeau NOMME ce qui a
   été atteint (« Blanc pur », « Gris moyen », « Saturation 75 % · Luminosité
   50 % »). Sans ce nom, un snap réussi et un snap raté seraient identiques à
   l'œil. Le double-clic sur l'**anneau** ne snappe rien, exprès.
6. **Une pastille ou une touche 1-6** : les deux réticules doivent sauter sur la
   couleur choisie.

> **Divergence assumée (orientation).** Chez nous la teinte 0 (rouge) est **en
> haut** et tourne dans le **sens horaire**. Procreate ne documente pas son
> orientation et ses captures en montrent une autre ; la nôtre est choisie parce
> qu'elle rend l'harmonie lisible (un complémentaire est en bas).

> **Non fait, assumé** : le zoom au pincement du disque (injugeable sans écran
> tactile → `docs/tests-tablette.md`) et la roue EP à 119 couleurs discrètes
> (arbitrage, pas tranche).

> **Réserve mesurée** : le panneau se rend par COUCHES CUITES hors écran (l'anneau
> et le fond du disque ne se recalculent qu'au changement de leur clé). Écart avec
> le dessin direct : 0,2 % d'octets sur les bords antialiasés (liserés à alpha
> 4-15), couleurs engagées IDENTIQUES, non jugé à l'œil. Coût par mouvement de
> pointeur, **compté en appels de `createLinearGradient` + `createRadialGradient`
> + `fillRect` + `fill` + `stroke` sur les contextes du panneau** (les `drawImage`
> sont comptés à part) : glisser dans le disque **4** au lieu de 328, glisser dans
> la roue d'Harmonie **7** au lieu de 367 ; glisser l'anneau reste à **134** parce
> que la teinte change vraiment à chaque mouvement et que le fond du disque doit
> donc recuire. Une autre convention de comptage donnera d'autres nombres : c'est
> celle-ci qui produit ceux-là.

> **À juger à la main (relevé par la garde)** : le snapping est déclenché par un
> **double-clic**, dont la synthèse est moins fiable au doigt et au stylet qu'à
> la souris — deux appuis trop espacés, et rien ne se passe. Le toast rend
> l'échec visible (pas de bandeau = pas de snap), mais si Reda le rate souvent
> au stylet, il faudra un second déclencheur (appui long, ou bouton).

## Tranche 3 — Harmonie (5 modes)

1. **LE NEUTRE** — voir le point 1 de la tranche 2, il vaut pour tout le diff.
2. **La roue d'Harmonie n'est PAS celle du Disque**, et une ligne sous la roue
   le dit : ici la teinte tourne et la **saturation** s'éloigne du centre, la
   luminosité est au curseur du dessous. Est-ce que la phrase suffit, ou est-ce
   que les deux onglets se ressemblent encore trop ?
3. **Les cinq modes** (Complémentaire, Divisé, Analogue, Triade, Tétrade) :
   choisir chacun, vérifier que le nombre de réticules et leur écartement
   changent visiblement. *Mesuré au pixel :* les angles des réticules
   correspondent à la table du handbook aux cinq modes, à 2° près.
4. **Taper un réticule secondaire en fait la couleur active** — c'est le geste
   du handbook (« taper un réticule pour peindre »).
5. **Le mode survit au rechargement** : choisir Triade, recharger la page,
   l'onglet Harmonie doit rouvrir sur Triade.
6. **Le curseur de luminosité** assombrit toute la roue (sa piste montre le
   résultat).

> **À juger à la main (relevé par la garde)** : la zone de capture d'un réticule
> secondaire fait **22 px de diamètre effectif**. Confortable au stylet et à la
> souris, serré au doigt (la cible recommandée est plutôt 44 px). Si Reda le
> trouve dur à attraper, l'élargir se fait en un chiffre — mais deux réticules
> voisins en mode Analogue ne sont qu'à 30° l'un de l'autre, donc élargir trop
> les ferait se voler les taps.

> **Différé à la tranche 5** : le ⌥clic qui enverrait un secondaire au
> **Secondary**. Le Secondary n'existe pas encore ; le brancher maintenant
> donnerait un geste sans effet observable. L'endroit exact où il se branchera
> est marqué en commentaire dans le code.

## Tranche 4 — Valeur (précision numérique)

1. **LE NEUTRE** — voir le point 1 de la tranche 2.
2. **Six curseurs doublés de six champs** : TSL (0-360 avec une décimale,
   0-100, 0-100) puis RVB (0-255). Glisser un curseur : les champs suivent.
   Taper dans un champ : les curseurs et l'hexadécimal suivent.
3. **Les refus s'annoncent.** Taper « 999 » dans Rouge, ou « bleu » dans le
   champ hexadécimal : un bandeau dit ce qui a été refusé **en nommant la
   saisie fautive**, et la valeur d'avant revient. *(Avant cette tranche, une
   saisie hexadécimale invalide ne faisait RIEN et la valeur fautive restait
   affichée — indiscernable d'un bug.)*
4. **Deux champs hexadécimaux, un seul modèle** : celui de l'en-tête et celui de
   la vue Valeur. Écrire dans l'un doit changer l'autre immédiatement.
5. **L'aller-retour est exact** : taper un code, changer d'onglet, revenir — le
   code doit être le même caractère pour caractère. *Prouvé dans le code par
   `__encre.colorRoundTrip()` : 1 022 couleurs (les 6 pastilles, les 8 sommets
   du cube RVB et leurs 8 voisins, 1 000 tirages déterministes), zéro écart.*
6. **Les chiffres disent leurs hypothèses** : le modèle est en flottant,
   l'affichage arrondit, et l'espace est le **sRGB** — c'est écrit dans les
   infobulles et dans l'en-tête de la vue.

> **Divergence assumée (déjà actée en tranche 1)** : le champ hexadécimal reste
> AUSSI dans l'en-tête commun, visible sur tous les onglets. Chez Procreate il
> ne vit que dans l'onglet Valeur.

## Tranche 5 — Primary / Secondary, History, comparaison

1. **LE NEUTRE** — ne pas ouvrir le panneau, dessiner deux minutes. *Mesuré :*
   empreintes de points ET de pixels identiques à la référence, trois modes.
2. **Les trois carrés de l'en-tête** : primaire (gauche), secondaire (droite),
   puis un petit carré « précédente » pour la comparaison. Cliquer le secondaire
   permute ; la touche **X** permute aussi ; ⌥clic sur le primaire idem.
   Vérifier que **⌘X coupe toujours une sélection au lasso** — la touche nue et
   la touche sous commande ne doivent pas se marcher dessus.
3. **L'History se remplit quand on DESSINE, pas quand on choisit.** Traîner un
   réticule pendant dix secondes : les dix créneaux ne bougent pas. Poser un
   trait : sa couleur arrive en tête. Reprendre une couleur déjà là : elle
   remonte sans se dupliquer. **Vider** annonce combien de couleurs sont parties.
4. **Le réticule scindé du Disque** : moitié haute = la couleur en construction,
   moitié basse = la dernière de l'History. Il n'apparaît qu'une fois l'History
   non vide — avant, il n'y aurait rien à comparer.
5. **Sous ciblage du fond de canvas**, les carrés de l'en-tête sont **gelés** :
   ils parlent de la brosse, et le bandeau bleu dit que le choix va au fond.
   Vérifier qu'ils reprennent vie à la fermeture du panneau.
6. **⌥clic sur un réticule secondaire de l'Harmonie** = envoyer cette couleur au
   **secondaire** sans toucher au primaire (un bandeau le confirme).

> **Décision sur le nit différé de la T1** : la paire est **GELÉE** pendant un
> ciblage `pickFor`, pas dédoublée par destination — elle compare la couleur de
> brosse qu'on avait à celle qu'on construit, et sous ciblage on ne construit
> pas une couleur de brosse ; une paire par destination aurait créé une seconde
> mémoire à tenir d'accord pour un mode transitoire, alors que le bandeau dit
> déjà où va le choix.

> **Divergence assumée** : le carré « actuelle » de la T1 a DISPARU — la couleur
> primaire est la couleur en cours d'édition, et deux carrés montraient la même
> valeur. Il ne reste que « précédente » en regard du primaire.

> **Réserve (une ligne de code porteuse)** : dans `noterUsage`, la sortie
> anticipée « la couleur est déjà en tête » est PORTEUSE, pas décorative —
> c'est elle qui borne l'écriture `localStorage` au CHANGEMENT de couleur. La
> retirer ferait écrire à chaque fin de trait : deux cents hachures de la même
> couleur valent zéro écriture avec elle, deux cents sans.

> **Question de gate (relevée par la garde)** : sous ciblage du fond de canvas,
> un ⌥clic sur un réticule secondaire de l'Harmonie change quand même la couleur
> SECONDAIRE — alors que les carrés de l'en-tête sont gelés, donc seul le
> bandeau transitoire le dit. Est-ce que ça surprend à l'usage, ou est-ce que
> c'est bien ce qu'on veut (construire sa paire pendant qu'on choisit un fond) ?
> Rien n'a été corrigé en attendant la réponse.

> **Divergence assumée (instant de capture)** : le handbook ne dit pas QUAND une
> couleur entre dans l'History. Nous capturons à l'**usage engagé** (trait
> terminé, fond posé), jamais au geste de choix. Chiffré : un seul glissement de
> réticule émet **25 valeurs distinctes** — capturer au geste remplit **10
> créneaux sur 10** d'un même bleu, et l'History ne compare plus rien.

> **Réserve (chemin non exercé au banc)** : le troisième chemin d'engagement —
> **« Remplir le calque » → History** — est posé structurellement (la ligne vit
> dans `fillLayer` au même rang que les deux autres sites, atteinte seulement si
> le trait de remplissage est créé) mais le banc n'a PAS su ouvrir le menu de
> calque synthétiquement : le cas a mesuré une absence, pas un résultat (leçon
> n°67c), et il n'est donc PAS compté comme prouvé. À vérifier ici même : Fill
> Layer d'une couleur → elle apparaît en tête de l'History.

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
