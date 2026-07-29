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

> **Réserve LEVÉE en T6 (le chemin est exercé et chiffré)** : le troisième
> chemin d'engagement — **« Remplir le calque » → History** — est prouvé au banc.
> Le menu de calque s'ouvre par son vrai déclencheur (clic droit sur une rangée
> du panneau Calques) ; le banc de la T5 ne l'avait pas trouvé et avait mesuré
> une absence (leçon n°67c). Mesuré : History `[]` → `[#7b2ff7]` en tête, **1
> trait créé** dans le document, bandeau « Calque rempli sur la vue courante ».
> **Contre-preuve** : le même geste sur un calque VIDE sous Alpha Lock est refusé
> (« Calque vide… »), **0 trait créé**, History **inchangée** — sans ce cas,
> « l'History a bougé » ne prouverait pas que c'est le remplissage qui l'a
> nourrie. Et un second remplissage de la MÊME couleur ne la double pas (1 trait
> de plus, History de même longueur, couleur toujours en tête).

## Tranche 6 — Palettes multiples (Compact / Cards)

1. **LE NEUTRE — ne pas ouvrir le panneau.** Dessiner deux minutes : trait, zoom,
   undo, gomme, calques. Rien ne doit avoir bougé. *Mesuré :* empreintes de
   points ET de pixels **bit-identiques** aux références, dans les trois modes
   (`?seed=1` fd9235d8 / f752cbb1 / 7 231 px d'encre ; dense `?seed=8000`
   add7494 / 4283bb5f / 10 589 ; `?legacy=1` fd9235d8 / 3fe1a57a / 7 230), et
   **0 appel de dessin** dans le panneau tant qu'il est fermé (contre-preuve :
   1 484 appels pendant un glissement dans le panneau ouvert).
2. **Le pied a un NOM.** Ouvrir le panneau : sous l'History, une ligne dit quelle
   palette est montrée, avec une **coche dans un rond bleu** ; en dessous, ses
   couleurs. Cette ligne est un bouton — elle mène à l'onglet Palettes. Vérifier
   qu'elle est là sur **les cinq onglets** (Disque, Classique, Harmonie, Valeur,
   Palettes). *Mesuré :* titre et pastilles identiques sur les 5 ; la coche rend
   `rgb(47,110,224)` (l'accent) en rayon 50 %.
3. **La barre d'onglets tient maintenant sur DEUX rangées.** C'est le seul
   changement visuel du haut du panneau, et il vient d'un défaut PRÉ-EXISTANT
   (point 12 ci-dessous). Est-ce que ça va, ou est-ce que deux rangées d'onglets
   gênent ?
4. **L'onglet Palettes.** En haut la liste (la palette cochée est l'active,
   chaque rangée montre un aperçu de ses couleurs), puis « + Nouvelle palette »,
   puis les couleurs de la palette active. **Compact** (rangées de 10, défaut) ou
   **Cards** (rangées de 3, avec le nom de la couleur). Le choix survit au
   rechargement.
5. **Le nom des couleurs (Cards).** Il est écrit en **italique** quand il est
   CALCULÉ (« Bleu », « Gris clair », « Rouge sombre » — table de secteurs
   teinte/saturation/luminosité, approximative et elle le dit) et en romain
   quand c'est vous qui l'avez donné : double-clic sur le nom pour le changer,
   nom vidé = retour au nom calculé. Est-ce que les noms tombent juste ?
6. **Créer / renommer / dupliquer.** Créer une palette (elle devient active),
   la renommer (double-clic sur son nom), la dupliquer. La palette **Défaut**
   ne se renomme pas et ne se supprime pas — mais elle se **duplique**, et la
   copie est modifiable : c'est sa sortie.
7. **Supprimer demande CONFIRMATION.** Le ✕ d'une palette devient un bouton
   rouge « Confirmer » et un bandeau dit ce qui va partir. Ne rien faire pendant
   4 secondes : il redevient ✕ tout seul. Confirmer : la palette part, et si
   c'était l'active, **le bandeau nomme celle qui prend sa place**.
8. **Réordonner en glissant une rangée** — exactement le geste des calques :
   fantôme qui suit le curseur, espace pointillé à la destination. L'ordre
   survit au rechargement. *Mesuré :* le glisser des CALQUES est resté
   **identique au relevé complet** (10 831 octets des deux côtés) après
   l'extraction du mécanisme partagé.
9. **Les touches 1-6 n'ont pas bougé.** Même avec une autre palette active,
   elles donnent les six couleurs fixes (`#1c1c1e #e04a3f #2662d9 #2e9245
   #f2a33c #f7f5f0`) — et rien du tout depuis un champ de saisie. *(C'est un
   arbitrage maintenant, plus un simple statu quo : voir l'encadré.)*
10. **« + palette » range la couleur courante dans la palette active**, et le
    dit (« … ajoutée à « X » (7 couleurs) »). Une couleur déjà présente est
    refusée **à voix haute**. Clic droit sur une pastille : la retirer.
11. **Vos anciennes pastilles perso sont là**, dans une palette nommée
    « Perso », dans le même ordre. C'est la migration — voir l'encadré.
12. **Le plafond de 12 a disparu.** Ajouter treize couleurs et plus : elles
    restent toutes.

> **Divergence assumée (1) — le pied ne montre plus que la palette ACTIVE.**
> Avant, il montrait les 6 pastilles fixes PUIS les perso. Désormais il montre la
> palette active, quelle qu'elle soit — le modèle Procreate. Les 6 couleurs
> fixes sont la palette « Défaut » : elles restent à un tap dans l'onglet
> Palettes, et les touches 1-6 continuent de les servir partout. Si tu préfères
> les voir en permanence, ça revient en une ligne.

> **Divergence assumée (2) — « + palette » sur la palette Défaut n'est PAS
> refusé, il est AIGUILLÉ.** La palette par défaut est fixe ; plutôt que de
> bloquer un geste dont l'intention est claire, la couleur part dans une palette
> neuve (« Ma palette ») qui devient active, et le bandeau dit exactement ce qui
> vient de se passer. Un refus sec aurait laissé sans chemin depuis l'état de
> départ.

> **Divergence assumée (3) — supprimer la palette active BASCULE, elle ne
> refuse pas.** La voisine devient active et le bandeau la nomme. C'est possible
> parce que « Défaut » est indestructible : il y a toujours une destination.
> Seule la palette Défaut refuse sa propre suppression (bouton désactivé, et
> l'infobulle dit pourquoi).

> **Question de gate (relevée par la garde) — les touches 1-6 adressent la
> palette FIXE, pas l'active.** C'était le comportement d'avant la tranche
> (aucune régression), mais depuis que les palettes s'activent, c'en est devenu
> un CHOIX : chez Procreate, les raccourcis d'une palette adressent la palette
> courante. Deux lectures défendables — « 1-6 = mes six couleurs, toujours les
> mêmes, où que je sois » contre « 1-6 = les six premières de ce que je regarde ».
> **Mis à jour par la tranche 8** : la palette fixe n'est plus fixe dans le
> temps — elle est FOURNIE PAR LE THÈME, donc les touches 1-6 changent quand tu
> changes de thème (sur Carbon, `1` donne son blanc). L'énoncé devient donc :
> « 1-6 = les six couleurs du THÈME » contre « 1-6 = les six premières de la
> palette active ». *Ce qu'on fera de la réponse :* si tu veux la palette active,
> c'est une ligne (`paletteActive().swatches[i]`, avec repli sur la couleur du
> thème quand la palette en compte moins de six — sinon une palette courte
> rendrait des touches mortes).

> **Défaut PRÉ-EXISTANT nommé, et FERMÉ pour la suite** : jusqu'ici, la 13ᵉ
> pastille perso **jetait la plus ancienne SANS le dire** (`customColors.shift()`,
> plafond de 12). Le plafond disparaît avec les palettes multiples — mais ce qui a
> déjà été jeté ne revient pas, et il valait mieux l'écrire que le taire.

> **Défaut PRÉ-EXISTANT mesuré, et corrigé au minimum** : la barre d'onglets
> DÉBORDAIT déjà du panneau avant cette tranche — mesuré sur la version d'avant,
> les QUATRE onglets s'étalaient sur 251 px pour 180 px utiles, et « Valeur »
> sortait de 26 px d'une fenêtre de 1 280 px. Le cinquième onglet aurait mis
> « Palettes » entièrement hors écran, donc inatteignable. Une seule ligne de
> style (la barre s'enroule) remet tout dans le panneau ; c'est le seul
> changement de mise en page que ce diff s'autorise en dehors de son sujet, et
> il est là parce que sans lui la tranche serait intestable.

> **La migration, cas par cas** (le vrai risque de la tranche — leçon n°36) :
> `encre-palette-v1` (liste plate) → `encre-palettes-v2` (palettes nommées).
> Lecture des DEUX formats, écriture du NEUF seul, et **v1 n'est jamais
> effacée** : on ne détruit pas la source d'une migration. *Mesuré sur un vrai
> `localStorage`, en rechargeant la page :* v1 seul → « Perso », 5 couleurs sur
> 5, dans l'ordre, v2 écrit une fois ; v2 présent → v1 ignorée ; les deux → v2
> gagne ; **v2 corrompu → repli sur v1, et le fichier corrompu n'est PAS
> écrasé** (relu octet pour octet après démarrage), avec une **alerte** dans
> l'onglet Palettes qui dit ce qui s'est passé et que la prochaine modification
> remplacera l'original — **et qui disparaît au moment exact où c'est fait**
> (mesuré : visible au démarrage, plus visible dès l'ajout d'une couleur qui
> réécrit le fichier ; contre-preuve sans le correctif : elle survivait à cette
> écriture et continuait donc de promettre une chose déjà faite) ; aucun des
> deux → la palette par défaut seule. Prouvé aussi dans le code par `__encre.palettesMigration()` :
> **11 cas, 0 échec**, avec **contre-preuve** — trois sabotages de la migration
> (une couleur perdue, ordre inversé, mauvais gagnant) font crier le même
> vérificateur (8, 8 et 1 cas en échec).

> **À juger à la main (relevé au banc)** : la confirmation de suppression se
> désarme toute seule au bout de 4 s. Si tu trouves ça court (le temps de lire le
> bandeau et de viser), c'est un chiffre à changer. Et la suppression d'une
> palette **n'a pas d'undo** — comme le retrait d'une pastille perso avant cette
> tranche ; les palettes sont des préférences, pas le document.

> **Réserve (trou bénin, relevé par la garde)** : cliquer la rangée de la palette
> DÉJÀ active ne désarme pas une confirmation armée sur une AUTRE rangée
> (`activerPalette` sort tôt quand l'id ne change pas). Le « Confirmer » reste
> donc affiché jusqu'à son minuteur de 4 s ou jusqu'à la prochaine vraie action.
> Rien ne part sans un second clic sur ce bouton-là : c'est une confirmation qui
> traîne, pas une suppression qui fuit. Non corrigé pour garder le diff sur son
> sujet.

## Tranche 7 — Panneau détachable (Color Companion)

1. **LE NEUTRE — ne pas ouvrir le panneau.** Dessiner deux minutes : rien ne doit
   avoir bougé. *Mesuré :* empreintes de points ET de pixels **bit-identiques**
   aux références, dans les trois modes.
2. **Détacher.** Le bouton `⇱` en haut à droite de l'en-tête sort le panneau en
   fenêtre flottante ; sa barre grise porte « Couleurs » et un ✕ qui le rattache.
   Le dock disparaît pendant ce temps — il n'y a qu'UN panneau, jamais deux.
   *Mesuré :* un seul `#selecteur-couleur` dans la page à chaque étape.
3. **La déplacer.** Glisser la barre grise : la fenêtre suit. Puis les gestes qui
   ont déjà cassé ailleurs — relâcher hors de l'écran, quitter l'onglet du
   navigateur en plein glissement, poser un second doigt : après chacun, bouger
   la souris **sans rien presser** ; la fenêtre ne doit PLUS bouger. *Mesuré :*
   les trois sorties (relâcher, annulation de pointeur, perte de focus) arrêtent
   le suivi ; un second doigt ne vole pas le geste.
4. **La révéler.** Fenêtre détachée, presser `C` (ou le bouton de la barre, ou
   « ◍ Couleurs » du QuickMenu) : elle se ferme, puis se rouvre **là où elle
   était**. Jamais un second panneau dans le dock.
5. **Elle reste pendant qu'on travaille.** Ouvrir le panneau Calques : la fenêtre
   couleur **ne se ferme plus** (c'est le sens d'un « compagnon »). **Échap ferme
   tout**, elle comprise — l'exception ne vaut que pour l'ouverture d'un autre
   panneau.
6. **Elle ne coûte rien.** Dessiner avec la fenêtre ouverte à côté : le trait doit
   être exactement comme d'habitude. *Mesuré :* **0 appel de dessin** du panneau
   pendant un tracé (contre-preuve : 1 484 pendant un glissement dans le
   panneau).
7. **Elle revient toujours dans l'écran.** Déplacer la fenêtre, recharger : elle
   est au même endroit. *Mesuré :* une position mémorisée à 5 000 × 5 000 est
   **recadrée** dans la fenêtre courante (1 028 × 304 sur 1 280 × 800, bord bas à
   792) et la clé est RÉPARÉE, pas seulement rattrapée à l'affichage. Une clé
   illisible laisse simplement le panneau dans son dock.

> **Divergence assumée (1) — ce n'est pas un troisième panneau.** La fenêtre ne
> duplique rien : c'est le MÊME sous-arbre qui change de parent. C'est ce qui
> rend « deux panneaux couleur » structurellement impossible, plutôt que garanti
> par une vérification. Conséquence assumée : le dock et la fenêtre ne peuvent
> pas être visibles en même temps.

> **Divergence assumée (2) — l'exclusivité des popovers a une exception.** Un
> panneau DÉTACHÉ n'est plus refermé par l'ouverture d'un autre. Échap, lui,
> ferme toujours tout. Sans cette exception, un compagnon qui disparaît dès
> qu'on ouvre les calques ne servirait à rien ; avec elle, deux panneaux peuvent
> être ouverts en même temps, ce qui n'était jamais arrivé dans ce projet.

> **Note d'architecture (à ne pas faire à tort)** : la factorisation d'un
> gestionnaire de fenêtres commun avec l'aide-mémoire et le Studio ne se
> déclenche PAS ici. Ces deux-là sont des panneaux plein écran avec leur propre
> cycle ; le compagnon ne fait que changer de parent et n'a rien à partager avec
> eux. Le dire évite de le refactorer un jour « pour uniformiser ».

## Tranche 8 — Les 6 thèmes de canvas EP

1. **LE NEUTRE** — voir le point 1 de la tranche 7 : identique, trois modes.
   Et **un document neuf est déjà en Whiteboard** : ce thème EST l'état d'origine
   du projet (papier `#f7f5f0`, encre `#1c1c1e`, les six couleurs actuelles), donc
   rien ne change tant qu'on ne choisit rien.
2. **Six vignettes en haut de l'onglet Palettes** : Whiteboard · Carbon · Chill ·
   Warm · Chalkboard · Blueprint. Chacune montre son fond et trois de ses
   couleurs — un nom seul aurait obligé à essayer pour voir. La ligne dessous
   nomme le thème courant.
3. **Choisir Carbon (sombre).** Le fond devient charbon, les six pastilles et les
   **touches 1-6** deviennent celles de Carbon, et la couleur courante devient
   son encre CLAIRE — sinon le premier trait serait invisible sur du noir.
   *Prouvé dans le code par `__encre.themes()` : les 6 thèmes ont un contraste de
   luminance de 0,77 à 0,90 entre encre et fond ; contre-preuve à 3 échecs quand
   on noircit l'encre des thèmes sombres.*
4. **TES TRAITS NE CHANGENT JAMAIS.** Dessiner, puis changer de thème : la
   couleur des traits posés est exactement la même. *Mesuré deux fois — sur le
   DOCUMENT (empreinte des points et des couleurs : `2ef50ec7` avant et après) et
   au PIXEL sur l'encre (2 474 px opaques, empreinte `4e2263a9` avant et après).*
5. **Re-taper le thème courant ne coûte RIEN.** *Mesuré : 0 recuisson du champ
   lointain (contre-preuve : un thème différent en déclenche 1), et le bandeau
   dit « déjà en place, rien à changer ».*
6. **Le fond changé à la main se voit.** Passer par Calques → « Fond de canvas »
   et choisir autre chose : la vignette du thème se désélectionne et la ligne dit
   « modifié à la main ». Re-taper la vignette rétablit le fond. *(La palette
   « Défaut » ne peut pas dériver — elle est fixe — et l'encre courante est
   exclue de la comparaison : c'est la couleur de brosse, elle change à chaque
   geste.)*
7. **Tes palettes perso ne bougent pas.** Créer une palette, y ranger deux
   couleurs, changer de thème : la liste et le fichier de palettes sont
   **inchangés octet pour octet**.
8. **Le thème survit au rechargement**, et **ne recuit rien au démarrage** : le
   fond restauré est déjà la vérité du document. *Mesuré : 0 recuisson au
   chargement, et les six pastilles portent bien les couleurs du thème mémorisé
   dès le premier affichage.*

> **Divergence assumée (1) — les six jeux de couleurs sont les NÔTRES.** La
> source EP donne les six NOMS et la règle (« change fond et palettes par défaut,
> pas les traits existants ») mais **aucune valeur hexadécimale**. Chaque thème
> est donc une interprétation : Carbon `#16161a`, Chill `#eaf1f6`, Warm
> `#f7efe2`, Chalkboard `#24352c`, Blueprint `#10335c`, Whiteboard = notre papier
> d'origine. À juger à l'œil — c'est le genre de choix qui ne se prouve pas.

> **Divergence assumée (2) — choisir un thème change la couleur COURANTE.** EP ne
> parle que du fond et des palettes par défaut. Nous posons aussi l'encre du
> thème, parce qu'un thème sombre laissé avec l'encre noire rendrait le premier
> trait invisible (leçon n°64). Le bandeau nomme les trois parties qui ont bougé.

> **Divergence assumée (3) — « Custom » n'est pas un bouton.** Chez EP c'est un
> septième thème à couleur libre. Chez nous l'état libre EXISTE déjà : c'est
> « modifié à la main » (ou « libre » avant tout choix), atteint en changeant le
> fond. Un bouton « Custom » qui ne ferait rien de plus aurait été un état sans
> effet observable.

> **Divergence assumée (4) — le thème est persisté en `localStorage`, pas en meta
> IndexedDB.** Le plan disait « à côté de `background` ». Mais la palette
> « Défaut » doit exister AVANT le premier affichage du panneau, et IndexedDB est
> asynchrone : un thème lu après coup aurait fait sauter les six pastilles et les
> touches 1-6 une fraction de seconde après le chargement. Le FOND, lui — la
> partie qui appartient vraiment au document — reste persisté là où il l'a
> toujours été.

> **LE COÛT MOTEUR, chiffré (la seule tranche de la vague qui touche le
> moteur)** : changer de thème change le fond, et l'encre translucide est
> pré-mélangée au fond dans les tuiles cuites (`mixToBg`) — tout le champ
> lointain se recuit. *Mesuré sur `?seed=8000` (8 000 traits) en vue dézoomée à
> ×0,02 : **1 recuisson, 18 frames pilotées jusqu'à stabilité (≈ 300 ms à 60 fps ;
> 764 ms de temps mural sous rasterisation logicielle, qui majore beaucoup un
> vrai GPU)**, avec **une frame quasi vide au tout début** puis un remplissage
> progressif (65 %, 92 %, 100 % de l'encre aux frames 2, 4 et 10).* **A/B
> décisif** : le MÊME changement de fond fait à la main par la rangée « Fond de
> canvas » coûte **exactement pareil** (1 recuisson, 18 frames, même frame vide).
> Le clignotement n'est donc PAS un défaut de cette tranche : c'est le coût du
> changement de fond, validé en 3B.2, que les thèmes rendent simplement plus
> facile à déclencher. À juger : est-ce acceptable sur un document chargé, ou
> faut-il une transition ?

> **Réserve (le banc ne peut pas tout dire)** : en mode `?seed=`, la persistance
> du document est désactivée — le fond n'est donc pas restauré au rechargement,
> et le thème mémorisé s'affiche alors comme « modifié à la main ». Sur le vrai
> canvas, le fond EST restauré et le thème se rouvre intact. Ça ne se vérifie que
> chez toi.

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
