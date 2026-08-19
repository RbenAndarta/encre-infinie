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

**Compte une heure.** L'ordre n'est pas décoratif : chaque étape suppose que la
précédente est passée, et la première décide si les neuf autres valent la peine.

### 0. LE NEUTRE, avant de lire quoi que ce soit d'autre

Ouvre ton canvas habituel et **dessine deux minutes sans rien toucher de neuf** :
un trait, un zoom profond, ⌘Z, un changement de calque, la couleur d'hier. Rien
de cette vague ne doit se manifester tant que tu n'as rien ouvert.

Ce qui doit être exactement comme avant : la latence sous la pointe, la couleur
courante restaurée, tes palettes, le fond du canvas, tes calques. **Si quelque
chose a bougé ici, arrête-toi et dis-le** — les neuf sections suivantes
n'auraient plus de sens, et c'est un bug de fond, pas un réglage à ajuster.

*Prouvé au banc, à titre indicatif seulement* : `?seed=1`, dense `?seed=8000` et
`?legacy=1` rendent des documents et des pixels **bit-identiques** à ceux d'avant
la vague. Mais un banc ne dessine pas — c'est ta main le juge.

### 1 à 10. Les sections, dans l'ordre du fichier

Elles se lisent dans l'ordre des tranches, et chacune commence par son propre
neutre (« ce qui ne doit PAS avoir bougé »). Les encadrés en citation sont des
**divergences assumées** : ce sont des choix que j'ai faits seul et sur lesquels
j'attends un oui, un non ou un « plus tard ». Ils sont récapitulés à la fin du
fichier, § Arbitrages.

### Ce qui ne peut PAS se juger au clavier et à la souris

Deux points de la vague dépendent de matériel, et il vaut mieux le savoir avant
de conclure « ça ne marche pas » (leçon n°81 — une fonction suspendue à un
capteur produit, en cas de silence, exactement la même chose qu'un bug) :

- **Wacom obligatoire — « Pression → secondaire » (T9).** À la souris et au
  trackpad, `e.pressure` vaut 0,5 partout : tous les traits sortent de la même
  couleur, et c'est **indiscernable d'un réglage à zéro**. Le Brush Studio
  affiche la pression réellement lue (« Pression du dernier essai ») après un
  trait dans le bloc d'essai — regarde cette ligne AVANT de juger le curseur.
- **Vrai GPU — la loupe de pipette (T10).** Tous mes chiffres viennent d'un
  rendu logiciel qui **majore** le coût du prélèvement. Chez toi, la loupe
  suivra peut-être le curseur en continu là où mon banc la voyait se replier :
  c'est le bon comportement, pas une différence à signaler.

### Ce qui reste hors banc

Tout ce qui exige un écran tactile — zoom au pincement du disque, pipette à deux
doigts, appui long — rejoint `docs/tests-tablette.md`, comme le scrub à trois
doigts de la 4.15.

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

Où : **Brush Studio → section « Dynamique de couleur »** (touche `Modify`, ou la
brosse dans la sidebar). Six curseurs, tous à zéro d'usine.

1. **LE NEUTRE** — rien n'est armé au premier lancement, et tant que rien ne
   l'est, **la couleur est celle de la palette, à la chaîne près**. Trois modes à
   comparer aux empreintes de la vague : `?seed=1` → `fd9235d8`/`f752cbb1`/`7231`,
   dense `?seed=8000` → `add7494`/`4283bb5f`/`10589`, `?seed=1&legacy=1` →
   `fd9235d8`/`3fe1a57a`/`7230`. *Prouvé aussi DANS le code : `__encre.colorDyn()`
   rend `neutre.identique = true` et `neutre.tiragesConsommes = 0` — au neutre,
   la couleur ressort telle quelle ET aucune machinerie d'aléa n'est traversée
   (leçon n°76). Contre-preuve `__encre.colorDyn(1)` : `identique` tombe à faux
   (`#ff2d55` → `#ff2952`) et le compteur de tirages passe à 5. Et sur 1 000
   couleurs tirées au hasard : 0 écart, 0 tirage consommé.*
2. **La bande d'aperçu dit ce que le réglage fera** — dix pastilles sous les
   curseurs : la primaire à gauche, la secondaire à droite (bords clairs), huit
   tirages entre les deux. Elle ne bouge pas tant qu'on ne touche à rien.
   *Mesuré : deux appels de suite rendent la même bande, et regarder le panneau
   laisse le tirage du trait en cours et la graine INTACTS.*
3. **Teinte à 20 %, tracer six traits.** Chacun a sa propre teinte, autour de la
   couleur choisie. Les traits DÉJÀ posés ne bougent pas.
4. **Secondaire à 100 %** (et une secondaire bien différente : touche `X` pour
   voir laquelle) : chaque trait se place au hasard entre les deux encres.
5. **Clarté / Obscurité** : deux poussées à sens unique (vers le blanc, vers le
   noir), comme les deux curseurs séparés de Procreate. Les deux armés à la fois
   se combattent — c'est le comportement de la source, pas un bug.
6. **Pression → secondaire** (le seul canal qui n'est pas un hasard) : appuyer
   fort donne la secondaire, effleurer donne la primaire. **La couleur du ruban
   se réajuste PENDANT le trait** (la moyenne bouge), et **c'est la dernière
   affichée qui est enregistrée** : regarde bien au lâcher, il ne doit y avoir
   aucun saut. **À la souris et au trackpad, ce curseur ne peut RIEN faire** —
   `e.pressure` y vaut 0,5 partout, donc tous les traits sortent de la même
   couleur ; la ligne « Pression du dernier essai » du panneau le DIT en toutes
   lettres après un trait dans le bloc d'essai (leçon n°81). Ce point-là se juge
   à la Wacom.
7. **⌘Z / ⌘⇧Z ne retirent jamais au sort.** Annuler puis rétablir un trait
   jitteré rend **exactement** la même couleur — elle est écrite dans le trait au
   moment où il est posé, pas recalculée. *Mesuré sur 4 traits jitterés
   (`#9c9c9c`, `#8c8c8c`, `#ced6d6`, `#ada5a5`) : après ⌘Z ×4 puis redo ×4, les
   couleurs du document ET l'empreinte des pixels sont identiques (`828c307f`,
   5 468 px d'encre). Contre-preuve à re-tirage forcé : les deux crient
   (`828c307f` → `f45ea90d`).*
   > **Une de mes trois sondes était AVEUGLE et n'est PAS comptée.** J'avais
   > ajouté un compteur « tirages consommés » censé prouver que rien n'a été
   > retiré au sort. Il lit `__encre.colorDyn().neutre.tiragesConsommes`, or
   > l'auto-test **reseed lui-même** juste avant de renseigner ce champ : il rend
   > 0 dans le nominal comme sous sabotage. La preuve tient sur les deux autres
   > sondes. Et l'`encre` seule n'aurait rien vu non plus (le sabotage change la
   > couleur, pas la géométrie) : seule l'empreinte FNV sépare les deux cas.
8. **La couleur qui entre dans l'History (T5) est celle du TRAIT**, pas celle de
   la palette : après un trait jitteré, la vignette qui apparaît en tête de
   l'History est la couleur réellement posée.
9. **Réglage PAR BROSSE.** Armer la teinte sur le Pinceau, passer au Stylo :
   celui-ci est resté neutre. Les six canaux entrent dans les **4 emplacements de
   mémoire** de la brosse (le `+` du popover) et **survivent au rechargement**.
   *Aller-retour prouvé par `__encre.presets()` : `couleur` figure dans `bouges`
   et jamais dans `perdus` ni `nonExerces`.*
10. **Une secondaire identique à la primaire le dit.** Si les seuls canaux armés
    sont « Secondaire » et/ou « Pression → secondaire » et que les deux encres
    sont les mêmes, la ligne « Effet » annonce « aucun effet VISIBLE » plutôt que
    de laisser croire à une panne.

> **Ce qui borne la mémoire, et pourquoi c'est écrit ici.** `textureFor` tient
> une texture 2×2 par couleur, **mesuré à 0,5-1,0 kB l'entrée** (A/B 1 contre
> 1 000 couleurs : 1 006 577 octets d'écart). Une couleur continue par trait,
> c'est une entrée par trait : **100 000 traits jitterés = 53 à 100 Mo**, ce qui
> est rédhibitoire sur le MacBook Air 8 Go. D'où la **grille de 5 bits par
> canal** — 32 niveaux, donc **32 768 entrées au plus, quoi qu'il arrive**.
> *Mesuré : 50 000 tirages tous canaux à fond → 11 432 couleurs distinctes,
> 0 hors grille ; 100 000 traits → 16 064 entrées ≈ 15,7 Mo au lieu de 97,7 ;
> un réglage réaliste (teinte 10 %, saturation 20 %, clarté 15 %) sur 1 000
> traits → **209 entrées**. Contre-preuve `__encre.colorDyn(2)` (quantification
> retirée) : 39 122 distinctes sur 50 000, au-dessus du plafond.*

> **Coût du chemin chaud, chiffré.** Au neutre : une comparaison de booléen au
> posé, une dans `ingerer`, une par frame — **0,008 µs** par appel de la fonction
> de couleur, jamais atteinte. Armée : **0,34 µs** par appel, au plus **un appel
> par frame** (0,00034 ms sur un budget de 8,33), plus **0,04 µs** de tirage une
> fois par trait. Le remplacement de texture n'a lieu que si la couleur
> QUANTIFIÉE change — un geste entier n'en demande qu'une poignée.

> **Divergence assumée (1) — le jitter est PAR TRAIT, jamais par tampon.** Le
> handbook (§ 5.8) distingue *Stamp Color Jitter* (la couleur varie LE LONG du
> trait) et *Stroke Color Jitter* (une couleur par trait). Nous livrons le
> second, entier — Hue, Saturation, Lightness, Darkness, Secondary Color, les
> cinq. Le premier exigerait une couleur PAR SOMMET : c'est la sixième instance
> de la famille « attribut par sommet + compositing ordonné » (vitesse→opacité,
> opacité d'effilage, gomme partielle, tilt→opacité, AlphaFilter) et il
> rouvrirait les coutures des leçons 40-42. Un seul chantier lèverait les six ;
> ce n'est pas un curseur.

> **Divergence assumée (2) — Color Pressure n'a qu'une cible sur quatre.** Le
> handbook attache la pression à Hue, Saturation, Brightness ET Secondary Color.
> Nous livrons **Secondary Color** seul. Ce n'est pas un mur — les trois autres
> sont une ligne chacune dans `couleurDeTrait`, à côté de celle qui existe — mais
> un arbitrage de budget. **Dis-moi si tu en veux d'autres.**

> **Divergence assumée (3) — la pression qui compte est la MOYENNE du geste.**
> Chez Procreate, Color Pressure décale la couleur du tampon sous la pointe :
> le trait change de couleur en chemin. Un trait chez nous porte UNE couleur,
> donc la grandeur qui la choisit doit être une grandeur du geste. La moyenne est
> le seul résumé qui ne dépende ni de l'endroit où l'on regarde ni de la durée du
> trait. Conséquence visible et voulue : le ruban se recolore pendant qu'on tire.

> **Divergence assumée (4) — dès qu'un canal est armé, la couleur est ramenée
> sur une grille de 32 niveaux par canal** (±1,6 % au plus). C'est le prix de la
> borne mémoire ci-dessus, et il est payé UNIQUEMENT par les brosses qui ont armé
> quelque chose : au neutre, la couleur de la palette sort intacte.

> **Réserve (le banc ne peut pas le dire)** : les huit points ci-dessus sont
> prouvés sur le MODÈLE (hors navigateur) et par lecture du diff. Le RENDU — le
> ruban qui se recolore sous la pointe, l'absence de saut au lâcher, le ressenti
> d'un jitter bien dosé — ne se juge que chez toi. Et le point 6 exige la Wacom :
> à la souris, `Pression → secondaire` est muet par construction.

> **Réserve (2)** : le **bloc d'essai** du Studio garde `hooks.color()`, la
> couleur de la palette — il ne montre PAS le jitter. C'est délibéré : il rejoue
> ses gestes en boucle, donc un tirage par rendu clignoterait et un tirage figé ne
> montrerait qu'un échantillon là où la bande d'aperçu en montre huit.

## Tranche 10 — Pipette pro

Armer : bouton pipette du popover de brosse, ou **tenir `⌥`**. Sortie : le clic
qui prélève, Échap, un re-clic sur le bouton, le relâché d'`⌥`, `⌥+Tab`.

1. **LE NEUTRE** — voir le point 1 de la tranche 9 : la pipette désarmée ne
   change rien, et surtout **elle ne lit rien**. *Prouvé au compteur :
   `__encre.pipetteReset()`, promener la pointe sur le canvas trente secondes,
   `__encre.pipette().lectures` doit valoir **0**.*
2. **La loupe apparaît sous la pointe** dès qu'on bouge, pipette armée ou `⌥`
   tenu : un cercle scindé — **en haut la couleur visée, en bas la couleur
   courante** — et l'hexadécimal juste dessous. Elle ne s'affiche PAS tant que
   la pointe n'est pas passée : armer au bouton puis regarder le coin haut
   gauche, il ne doit rien y avoir.
3. **Elle dit quand il n'y a rien.** Viser une zone vide en portée « calque
   actif » (point 5) : la moitié haute devient transparente et le texte dit
   « rien ici ». Cliquer là ne pose PAS de couleur — un toast le dit. *Sans ça,
   on prélèverait le noir du tampon comme si c'était une encre (leçon n°48).*
4. **Le clic prélève exactement le pixel visé**, et la loupe s'éteint. La
   couleur qui arrive dans la palette est celle que la loupe montrait.
5. **`Maj` bascule la portée** : sans, on prélève le **composite** (ce que l'œil
   voit, fond compris) ; avec, le **calque ACTIF seul**. Le texte sous la loupe
   nomme la portée quand elle n'est pas celle par défaut. À essayer sur un
   surligneur translucide posé sur un trait noir : les deux portées donnent deux
   couleurs différentes, et c'est le but.
6. **LE POINT CHAUD — c'est ce qu'il faut regarder.** Armer la pipette sur le
   document DENSE (`?seed=8000`), balayer, puis :
   `__encre.pipette()` → `ms.mediane`, `ms.pire`, `regime`, `lectures`.
   - `lectures` doit rester **≤ 1 par frame** (compare-le à ~60 × les secondes
     de balayage, jamais davantage).
   - Si `ms.mediane > 4`, la loupe est **passée d'elle-même en régime
     « au repos »** : elle ne lit plus qu'une fois la pointe immobile 90 ms, et
     le texte sous le cercle affiche « au repos ». C'est prévu, pas un bug.
   - `ms.pire` **ne doit jamais valoir 0** dès qu'une lecture a eu lieu : il
     inclut le calibrage, donc la première lecture, qui est la plus chère.
     *(Il rendait 0 dans une première version — il n'était écrit qu'après le
     calibrage, si bien qu'un régime passant en « repos » le laissait à zéro
     alors que la médiane valait 12,6. Corrigé et mesuré : 68,8 ms pour une
     médiane de 13,5.)*
   - **Contre-preuve de la borne** : `__encre.pipetteSabotage(true)`,
     `__encre.pipetteReset()`, balayer une seconde → `lectures` doit exploser
     (autant que d'événements pointeur, pas de frames). `pipetteSabotage(false)`
     pour revenir. *Sans cette contre-preuve, « une lecture par frame » ne serait
     qu'une phrase (leçon n°75).*
7. **Elle ne s'invite jamais dans un trait.** Commencer un trait, puis presser
   `⌥` sans lâcher : **aucune loupe, aucune lecture** (`lectures` inchangé).
   *C'était le vrai risque de la tranche — un `readPixels` synchrone par frame
   sous la pointe.*
8. **Les sorties, toutes.** Échap ; relâcher `⌥` sans bouger la pointe ; `⌥+Tab`
   vers une autre application puis revenir. Dans les trois cas la loupe a
   disparu et `lectures` a cessé d'augmenter.

> **⚠️ MES CHIFFRES SONT DES PLAFONDS, pas la vérité de ta machine.** Tout ce qui
> suit a été mesuré sous **SwiftShader** (rasterisation LOGICIELLE) : sur le
> document dense, une lecture y coûte **12,6 à 13,5 ms de médiane** et la toute
> première **68 à 243 ms** selon les passes. Ces valeurs **majorent** franchement.
> Conséquence pratique : mon banc voit la loupe se replier en régime « au repos »
> dès la huitième lecture — **chez toi, sur un vrai GPU, elle restera peut-être en
> « direct » tout le temps, et c'est le comportement SOUHAITÉ**, pas une
> différence à signaler. Ce qu'il faut relever, c'est ton propre `ms.mediane` et
> ton `regime` : eux seuls disent ce que la loupe coûte réellement.

> **Le calibrage se paie UNE fois par session.** Les huit premières lectures
> mesurent le coût et décident du régime ; elles ne recommencent pas à chaque
> `⌥`, parce que le GPU ne change pas en cours de route. *Mesuré : passe 1 = 8
> lectures et 180 ms de temps de frame ; passes 2 et 3 = **0 lecture, 0,3 ms** —
> 180 ms économisés dès le second armement.* Prix assumé et écrit : un document
> qui devient beaucoup plus dense après le calibrage garde un régime décidé sur
> l'ancienne densité. C'est le sens sûr — le régime ne peut qu'être trop prudent,
> jamais trop gourmand, puisqu'il ne remonte jamais vers « direct ».

> **« au repos » peut apparaître EN COURS DE SESSION, et ce n'est pas un bug.**
> Le calibrage ne se refait pas ; mais **DEUX lectures lentes CONSÉCUTIVES**
> (au-dessus de 8,33 ms, le budget d'une frame à 120 Hz) font sortir du régime
> « direct ». Sinon un verdict rendu sur un document léger tiendrait après que tu
> l'as chargé de traits et de calques.
>
> *Mesuré, en trois cas.* **(A) Le vrai cas dense** : document de 6 traits →
> « direct » ; 25 calques ajoutés (chemin composite) → première lecture à 428 ms,
> régime **encore « direct »** ; deuxième lecture lente → **« au repos »**, et il
> n'en ressort plus. **(B) Une lente injectée puis isolée** (44 ms sur 4 calques)
> → le régime **reste « direct »**. **(C) Le bruit réel** : 200 lectures sur le
> document de 6 traits, une lente isolée survenue spontanément à **17,7 ms**,
> zéro paire consécutive → **« direct »** du début à la fin.
>
> *Contre-preuve, échappée retirée* : le régime reste « direct » quoi qu'il
> arrive et la loupe continue de lire **24 fois par passe sur des lectures
> montées jusqu'à 17 SECONDES**.
>
> **Pourquoi deux et pas une.** Une première version basculait sur une lecture
> UNIQUE, et deux exécutions du même banc sur le MÊME document de six traits ont
> rendu des verdicts opposés : une lecture isolée à 10,7 ms (médiane 0,2)
> dégradait la loupe pour toute la session. Chez toi, ç'aurait été une loupe
> molle sur un canvas vide — indiscernable d'un bug. Une pause du ramasse-miettes
> ne produit pas deux lectures lentes d'affilée ; un document dense les produit en
> continu. Le prix de cette certitude : **une lecture lente de plus** dans le vrai
> cas dense. Le régime ne bouge QUE vers le prudent — jamais l'inverse, donc
> aucune oscillation possible.

> **La bascule de portée `Maj` est prouvée AILLEURS que dans le banc des bornes.**
> Sur le document dense, la passe qui l'exerce a fait **0 lecture** : le régime
> était déjà en « repos » et un balayage continu ne s'arrête jamais les 90 ms
> qu'il exige. Le texte affichait bien `rien ici · calque actif · au repos`, mais
> ça ne prouve que l'étiquette. Ce qui prouve la portée, c'est le banc « la loupe
> lit vraiment » : trait connu `#1c1c1e`, portée composite → `#1c1c1e`, portée
> calque actif → `#1c1c1e · calque actif`, et la sonde de pixel indépendante
> confirme `[28,28,30,255]`. Trois voies qui concordent.

> **Divergence assumée (1) — la bascule de portée est `Maj`, pas un second
> doigt.** Chez Procreate, un deuxième doigt bascule calque actif ↔ composite
> pendant le maintien. Le juge n'a pas de dalle tactile : la touche modificatrice
> est la traduction la plus proche.

> **Divergence assumée (2) — la loupe ne GROSSIT pas.** Chez Procreate c'est une
> loupe au sens propre (le canvas agrandi sous le cercle). Ici le cercle montre
> **la couleur**, pas les pixels alentour, parce qu'agrandir demanderait de lire
> un carré de N×N pixels à chaque frame au lieu d'un seul — le coût du point 6
> multiplié par N². Le réticule scindé (handbook § Color) répond à la question
> qu'on se pose vraiment : « est-ce que cette couleur-là change quelque chose ? »

> **Divergence assumée (3) — le clic lit une fois de plus.** La loupe montre la
> lecture de la frame précédente ; le clic en refait une, à la position exacte du
> pointeur. Sur un dégradé, se contenter de la dernière poserait une couleur
> voisine de celle qu'on visait. C'est une lecture sur un événement DISCRET —
> exactement ce que faisait déjà le code d'avant la tranche.

> **Réserve** : la portée « calque actif » extrait `stack.activeRoot()`, la même
> racine que les vignettes. Elle ne passe donc ni par l'opacité de calque, ni par
> son blend mode, ni par l'écrêtage — elle rend l'encre du calque telle qu'elle
> est peinte, pas telle qu'elle est composée. C'est le comportement voulu (« que
> contient CE calque ici ») mais ça se juge à l'œil.

## Arbitrages

*(Section reconstituée le 2026-08-19. Elle était restée le GABARIT du cadrage —
sept candidats commentés, « à confirmer ou remplacer au fil des tranches », que
les tranches n'ont jamais remplacés. Les vraies décisions, elles, ont bien été
prises et écrites : chaque tranche les a posées en encadré dans SA section, sous
« Divergence assumée », « Question de gate » ou « À juger à la main ». Elles sont
rassemblées ici, chacune avec **la ligne où elle vit en entier** et **le commit
qui l'a posée**. Rien n'a été fabriqué : une tranche sans encadré n'a pas
d'entrée.)*

**Dire « oui », « non » ou « plus tard » suffit pour chacune.** Le détail, les
chiffres et le raisonnement sont à la ligne citée — ces lignes ne les recopient
pas.

### ⚠️ CELUI-LÀ D'ABORD — il commande cinq fonctionnalités d'un coup

**A. Veux-tu pouvoir REMPLIR la zone délimitée par tes traits ?**
(arbitrage B de `docs/comparatif-procreate.md` §3, posé au cadrage de la vague,
jamais tranché.) Il commande **ColorDrop, SwatchDrop, la Reference layer, Live
Paint et Shape Builder** — cinq entrées de la parité Procreate qui tiennent
toutes au même mécanisme. C'est le seul de cette liste dont la réponse ouvre ou
ferme un chantier entier.

### Tranche 1 — la coquille (commit `3cebc26`)

| # | l'arbitrage | où |
|---|---|---|
| 1 | **Le sélecteur est TOUJOURS déplié** quand le panneau est ouvert : le gros pastillon a disparu, remplacé par la paire actuel/précédent. C'est le geste Procreate et ça supprime un état — mais ça supprime aussi la vue compacte « juste les 6 pastilles ». Elle revient en une ligne si tu la veux. | L113 |
| 2 | **Le champ hexadécimal vit dans l'en-tête COMMUN**, visible sur tous les onglets ; chez Procreate il est dans l'onglet Valeur. Le juge est au clavier. | L113, re-dit L230 |
| 3 | **Une couleur choisie ailleurs** (pastille, touche 1-6, pipette) est désormais ADOPTÉE par le modèle du sélecteur. C'est une correction, pas un goût — mais elle change ce que tu vois en rouvrant le panneau. | L113 |

### Tranches 2-4 — Disque, Harmonie, Valeur (commit `76c184f`)

| # | l'arbitrage | où |
|---|---|---|
| 4 | **Orientation du disque** : la teinte 0 (rouge) est EN HAUT et tourne dans le sens HORAIRE. Procreate ne documente pas la sienne. | L152 |
| 5 | **La roue EP à 119 couleurs discrètes n'est PAS faite** — c'est un arbitrage, pas une tranche : le Disque est continu. (Le zoom au pincement du disque est reporté au jour tablette.) | L157 |
| 6 | **Le snapping du disque est au DOUBLE-CLIC**, dont la synthèse est moins fiable au doigt et au stylet qu'à la souris. S'il te rate souvent, il faudra un second déclencheur (appui long, ou bouton). | L173 |
| 7 | **La zone de capture d'un réticule secondaire fait 22 px** de diamètre effectif (la cible recommandée au doigt est 44). L'élargir est un chiffre — mais en mode Analogue deux réticules ne sont qu'à 30° l'un de l'autre et se voleraient les taps. | L197 |

### Tranche 5 — Primary/Secondary, History (commit `5986ee5`)

| # | l'arbitrage | où |
|---|---|---|
| 8 | **Le carré « actuelle » a DISPARU** : la primaire EST la couleur en cours d'édition, deux carrés montraient la même valeur. Il ne reste que « précédente ». | L263 |
| 9 | **Sous ciblage du fond de canvas, un ⌥clic sur un réticule d'Harmonie change quand même la SECONDAIRE** — alors que les carrés de l'en-tête sont gelés, donc seul le bandeau transitoire le dit. Surprenant, ou bien ce qu'on veut (construire sa paire pendant qu'on choisit un fond) ? **Rien n'a été corrigé en attendant ta réponse.** | L273 |
| 10 | **L'History capture à l'USAGE ENGAGÉ** (trait terminé, fond posé), jamais au geste de choix. Le handbook ne dit pas quand. | L280 |

### Tranche 6 — Palettes multiples (commit `d2b0330`)

| # | l'arbitrage | où |
|---|---|---|
| 11 | **Le pied ne montre plus que la palette ACTIVE**, plus les 6 fixes puis les perso. | L352 |
| 12 | **« + palette » sur la palette Défaut n'est pas REFUSÉ, il est AIGUILLÉ** (l'intention est claire, on la sert ailleurs plutôt que de bloquer le geste). | L359 |
| 13 | **Supprimer la palette active BASCULE** sur la voisine au lieu de refuser ; le bandeau la nomme. | L366 |
| 14 | **Les touches 1-6 adressent la palette du THÈME, pas l'active.** ⚠️ Mis à jour par la tranche 8 : la palette « fixe » est FOURNIE PAR LE THÈME, donc `1` change quand tu changes de thème. Deux lectures défendables — « 1-6 = les six couleurs du thème » contre « 1-6 = les six premières de ce que je regarde ». Chez Procreate, ce serait la palette courante. **Une ligne à changer si tu veux l'autre.** | L372 |
| 15 | **La confirmation de suppression se désarme seule au bout de 4 s**, et **supprimer une palette n'a PAS d'undo** (les palettes sont des préférences, pas le document). | L419 |

### Tranche 7 — Color Companion (commit `fba47c3`)

| # | l'arbitrage | où |
|---|---|---|
| 16 | **Le panneau détaché n'est pas un troisième panneau** : c'est le MÊME sous-arbre qui change de parent. C'est ce qui rend « deux panneaux couleur » structurellement impossible. | L465 |
| 17 | **Un panneau DÉTACHÉ n'est plus refermé par l'ouverture d'un autre** — l'exclusivité des popovers a donc une exception. Échap ferme toujours tout. | L471 |

### Tranche 8 — les 6 thèmes de canvas (commit `fba47c3`)

| # | l'arbitrage | où |
|---|---|---|
| 18 | **Les six jeux de couleurs sont les NÔTRES.** EP donne les six NOMS et la règle, mais **aucune valeur hexadécimale** : Carbon `#16161a`, Chill `#eaf1f6`, Warm `#f7efe2`, Chalkboard `#24352c`, Blueprint `#10335c`, Whiteboard = notre papier. **À juger à l'œil — c'est le genre de choix qui ne se prouve pas.** | L520 |
| 19 | **Choisir un thème change aussi la couleur COURANTE.** EP ne parle que du fond et des palettes ; nous posons l'encre aussi, sinon un thème sombre laisse le premier trait invisible. Le bandeau nomme les trois parties qui bougent. | L527 |
| 20 | **« Custom » n'est pas un bouton** : l'état libre existe déjà (« modifié à la main »). | L532 |
| 21 | **Le thème est persisté en `localStorage`**, pas en meta IndexedDB comme le plan le disait. | L538 |
| 22 | **Le changement de fond fait CLIGNOTER** (1 recuisson, 18 frames pilotées, une frame quasi vide au début). ⚠️ **A/B décisif : le même changement fait à la main coûte EXACTEMENT pareil** — ce n'est pas un défaut des thèmes, c'est le coût du changement de fond, que les thèmes rendent seulement plus facile à déclencher. **À juger : acceptable sur un document chargé, ou faut-il une transition ?** | L558 |

### Tranche 9 — Color Dynamics (commit `b35e900`)

| # | l'arbitrage | où |
|---|---|---|
| 23 | **Le jitter est PAR TRAIT, jamais par tampon.** Le handbook distingue les deux ; le nôtre est le *Stroke* Color Jitter. C'est le 6ᵉ mur de la famille « attribut par sommet ». | L653 |
| 24 | **Color Pressure n'a qu'une cible sur quatre** : Secondary Color seul, là où le handbook attache aussi Hue, Saturation et Brightness. Ce n'est pas un mur — une ligne chacune — c'est un arbitrage de budget. **Dis-moi si tu en veux d'autres.** | L663 |
| 25 | **La pression qui compte est la MOYENNE du geste**, parce qu'un trait chez nous porte UNE couleur. | L669 |
| 26 | **Dès qu'un canal est armé, la couleur est ramenée sur une grille de 32 niveaux par canal** (±1,6 % au plus) — le prix de la borne mémoire. | L676 |

### Tranche 10 — Pipette pro (commit `b35e900`)

| # | l'arbitrage | où |
|---|---|---|
| 27 | **La bascule de portée est `Maj`, pas un second doigt** (le juge n'a pas de dalle tactile). | L800 |
| 28 | **La loupe ne GROSSIT pas** : le cercle montre LA COULEUR, pas les pixels agrandis. | L805 |
| 29 | **Le clic relit une fois de plus** que ce que la loupe montrait (elle affiche la frame précédente). Sur un dégradé, s'y fier au pixel près peut décevoir. | L812 |

---

**Ce qui n'est PAS ici, et pourquoi.** Les sept candidats du gabarit de cadrage
qui n'ont pas survécu aux tranches ne sont pas repris : le champ hexa, le Disque
continu, l'History à l'usage engagé, les six jeux de thèmes, le jitter par trait
et la loupe temps réel sont devenus les entrées 2, 5, 10, 18, 23 et 28 ci-dessus,
avec ce qui a réellement été livré ; l'arbitrage B est en tête. **Aucune tranche
n'a été laissée de côté** : les dix en ont chacune au moins une.

## Réserves dites franchement

<!-- À remplir en fin de vague. Ce qui n'a PAS pu être prouvé, et pourquoi :
     mesures sous rasterisation logicielle, gestes tactiles hors banc, coûts
     dérivés plutôt que mesurés (une fonctionnalité qui n'existe pas ne se
     mesure pas), migrations de localStorage éprouvées sur données de banc et
     non sur les palettes réelles de Reda. -->
